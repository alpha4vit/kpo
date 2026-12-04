package com.kpo.queue.dispatcher

import com.kpo.queue.db.EventRow
import com.kpo.queue.db.Store
import com.kpo.queue.db.TicketRow
import com.kpo.queue.db.WindowRow
import com.kpo.queue.domain.Client
import com.kpo.queue.domain.QueueDispatcher
import com.kpo.queue.domain.ServiceCategory
import com.kpo.queue.domain.ServiceWindow
import com.kpo.queue.domain.TicketStatus
import com.kpo.queue.domain.WindowStatus
import com.kpo.queue.dto.MetricsDto
import com.kpo.queue.dto.StateSnapshot
import com.kpo.queue.dto.TicketDto
import com.kpo.queue.dto.WindowDto
import com.kpo.queue.kafka.PendingTicket
import com.kpo.queue.kafka.QueueEventBus
import com.kpo.queue.ws.QueueWebSocketHub
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import org.slf4j.LoggerFactory
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.ConcurrentSkipListSet

/**
 * Concrete [QueueDispatcher]: owns windows, the Kafka-backed pending queue,
 * persistence and real-time broadcast. All public mutating operations are
 * serialized through [mutex] so window/ticket state stays consistent.
 */
class QueueDispatcherImpl(
    private val bus: QueueEventBus,
    private val hub: QueueWebSocketHub,
) : QueueDispatcher {

    private val log = LoggerFactory.getLogger(QueueDispatcherImpl::class.java)
    private val json = Json { ignoreUnknownKeys = true }
    private val mutex = Mutex()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)

    private val windows = ConcurrentHashMap<String, ServiceWindow>()

    /** Kafka-fed buffer of waiting tickets, ordered by registration time. */
    private val pending = ConcurrentSkipListSet<PendingTicket>()

    private val clientNames = listOf(
        "Анна К.", "Борис М.", "Вера Л.", "Григорий С.", "Дарья Н.",
        "Егор П.", "Жанна Т.", "Илья В.", "Ксения Р.", "Лев Д.",
        "Мария К.", "Никита О.", "Ольга Ш.", "Павел Ж.", "Руслан А.",
        "Светлана Е.", "Тимур Г.", "Ульяна И.", "Фёдор Б.", "Элина У.",
    )
    private var autoClientSeq = 0

    // ------------------------------------------------------------------
    // lifecycle
    // ------------------------------------------------------------------

    override suspend fun initialize() {
        withContext(Dispatchers.IO) {
            loadWindows()
            // Rebuild the pending buffer from DB so restarts don't lose the queue.
            Store.waitingTickets().forEach { pending.add(it.toPending()) }
            if (Store.allTickets().isEmpty()) {
                log.info("Empty database — seeding demo data")
                resetDemo()
            }
        }
        bus.startConsumer()
        // Periodic queue-depth balancing / metrics logging.
        scope.launch {
            while (isActive) {
                delay(15_000)
                runCatching { balanceAndRoute() }
            }
        }
    }

    private fun loadWindows() {
        val rows = Store.allWindows()
        if (rows.isEmpty()) return
        rows.forEach { it.toServiceWindow().also { w -> windows[w.id] = w } }
    }

    private fun WindowRow.toServiceWindow(): ServiceWindow {
        val services = supportedServices
            ?.split(',')
            ?.mapNotNull { ServiceCategory.fromCode(it.trim()) }
            ?.toSet()
        return ServiceWindow(
            id = id,
            number = number,
            name = name,
            operatorName = operatorName,
            occupiedBy = occupiedBy,
            status = WindowStatus.entries.firstOrNull { it.frontendCode == status } ?: WindowStatus.FREE,
            supportedServices = services,
            dispatcher = this@QueueDispatcherImpl,
        )
    }

    private fun TicketRow.toClient(): Client = Client(
        id = id,
        ticketNumber = ticketNumber,
        customerName = customerName,
        serviceCategory = ServiceCategory.fromCode(serviceCode) ?: ServiceCategory.PAYMENTS,
        registeredAt = Instant.ofEpochMilli(registeredAt),
        status = TicketStatus.fromFrontend(status) ?: TicketStatus.WAITING,
        calledAt = calledAt?.let(Instant::ofEpochMilli),
        servedAt = servedAt?.let(Instant::ofEpochMilli),
        completedAt = completedAt?.let(Instant::ofEpochMilli),
        windowId = windowId,
        result = result,
    )

    private fun TicketRow.toPending() = PendingTicket(id, serviceCode, registeredAt)

    private fun windowOrNull(id: String): ServiceWindow? = windows[id]

    // ------------------------------------------------------------------
    // registration
    // ------------------------------------------------------------------

    override suspend fun registerClient(serviceCode: String, clientName: String?): Client = mutex.withLock {
        val category = ServiceCategory.fromCode(serviceCode)
            ?: throw IllegalArgumentException("Неизвестная услуга: $serviceCode")
        val name = clientName?.takeIf { it.isNotBlank() }
            ?: clientNames[autoClientSeq++ % clientNames.size]
        val seq = Store.nextAppCounter("ticket_seq")
        val ticketNumber = Store.nextTicketNumber(category)
        val client = Client(
            id = "t$seq",
            ticketNumber = ticketNumber,
            customerName = name,
            serviceCategory = category,
            registeredAt = Instant.now(),
        )
        Store.insertTicket(
            id = client.id,
            ticketNumber = client.ticketNumber,
            serviceCode = category.code,
            customerName = name,
            status = TicketStatus.WAITING.frontendCode,
            registeredAt = client.registeredAt.toEpochMilli(),
        )
        pending.add(PendingTicket(client.id, category.code, client.registeredAt.toEpochMilli()))
        client.publishToQueue(bus)
        bus.publishDomainEvent("registration", """{"ticket":"${client.ticketNumber}"}""")
        logEvent(
            "registration",
            "Зарегистрирован талон ${client.ticketNumber} (${category.short})",
            "neutral",
        )
        broadcast()
        client
    }

    // ------------------------------------------------------------------
    // window operations (called through ServiceWindow)
    // ------------------------------------------------------------------

    override suspend fun consumeNext(window: ServiceWindow): Client? = mutex.withLock {
        if (window.status == WindowStatus.ON_BREAK || window.status == WindowStatus.ERROR) return null
        val existing = Store.activeTicketForWindow(window.id)
        if (existing != null) return existing.toClient()

        val codes = window.supportedServices?.map { it.code }?.toSet()
        var guard = 0
        while (guard++ < 50) {
            val pendingMatch = pending.firstOrNull { codes == null || it.serviceCode in codes }
            val dbMatch = Store.oldestWaiting(codes)
            val chosen = when {
                pendingMatch != null && dbMatch != null ->
                    if (pendingMatch.registeredAt <= dbMatch.registeredAt) {
                        Store.getTicket(pendingMatch.ticketId) ?: dbMatch
                    } else dbMatch
                pendingMatch != null -> Store.getTicket(pendingMatch.ticketId)
                else -> dbMatch
            } ?: return null

            if (chosen.status != TicketStatus.WAITING.frontendCode) {
                pending.remove(chosen.toPending())
                continue
            }

            // Commit/consume: drop from pending buffer and mark CALLED.
            pending.remove(chosen.toPending())
            val now = System.currentTimeMillis()
            Store.updateTicket(
                chosen.id,
                status = TicketStatus.CALLED.frontendCode,
                calledAt = now,
                windowId = window.id,
            )
            if (window.status == WindowStatus.FREE) {
                window.status = WindowStatus.BUSY
                persistWindowStatus(window)
            }
            val client = chosen.copy(
                status = TicketStatus.CALLED.frontendCode,
                calledAt = now,
                windowId = window.id,
            ).toClient()
            logEvent("call", "Талон ${client.ticketNumber} вызван на ${window.name}", "info")
            bus.publishDomainEvent("call", """{"ticket":"${client.ticketNumber}","window":"${window.id}"}""")
            broadcast()
            return client
        }
        null
    }

    override suspend fun startService(window: ServiceWindow): Client? = mutex.withLock {
        val row = Store.windowTickets(window.id)
            .firstOrNull { it.status == TicketStatus.CALLED.frontendCode } ?: return null
        val now = System.currentTimeMillis()
        Store.updateTicket(row.id, status = TicketStatus.IN_SERVICE.frontendCode, servedAt = now)
        val client = Store.getTicket(row.id)!!.toClient()
        logEvent("start", "Начато обслуживание ${client.ticketNumber} на окне ${window.number}", "busy")
        bus.publishDomainEvent("start", """{"ticket":"${client.ticketNumber}"}""")
        broadcast()
        client
    }

    override suspend fun skipClient(window: ServiceWindow): Client? = mutex.withLock {
        val row = Store.windowTickets(window.id)
            .firstOrNull { it.status == TicketStatus.CALLED.frontendCode } ?: return null
        Store.updateTicket(
            row.id,
            status = TicketStatus.WAITING.frontendCode,
            clearWindow = true,
            clearTimes = true,
        )
        pending.add(row.toPending())
        recomputeWindowStatus(window)
        val client = Store.getTicket(row.id)!!.toClient()
        logEvent("skip", "Клиент ${client.ticketNumber} не подошёл, возвращён в очередь", "neutral")
        broadcast()
        client
    }

    override suspend fun completeService(window: ServiceWindow, result: String): Client? = mutex.withLock {
        val row = Store.windowTickets(window.id)
            .firstOrNull {
                it.status == TicketStatus.IN_SERVICE.frontendCode ||
                    it.status == TicketStatus.CALLED.frontendCode
            } ?: return null
        val now = System.currentTimeMillis()
        val startedAt = row.servedAt ?: row.calledAt ?: now
        Store.updateTicket(
            row.id,
            status = TicketStatus.COMPLETED.frontendCode,
            completedAt = now,
            result = result,
        )
        Store.insertServiceLog(
            ticketId = row.id,
            windowId = window.id,
            startedAt = startedAt,
            completedAt = now,
            durationSec = ((now - startedAt) / 1000).toInt(),
            result = result,
        )
        recomputeWindowStatus(window)
        val client = Store.getTicket(row.id)!!.toClient()
        val ok = result == "SUCCESS"
        logEvent(
            if (ok) "complete" else "error",
            "Талон ${client.ticketNumber} ${if (ok) "завершён" else "завершён с ошибкой"} на окне ${window.number}",
            if (ok) "free" else "error",
        )
        bus.publishDomainEvent("complete", """{"ticket":"${client.ticketNumber}","result":"$result"}""")
        broadcast()
        client
    }

    override suspend fun cancelClient(ticketId: String): Client? = mutex.withLock {
        val row = Store.getTicket(ticketId) ?: return null
        if (row.status != TicketStatus.WAITING.frontendCode && row.status != TicketStatus.CALLED.frontendCode) {
            return null
        }
        val now = System.currentTimeMillis()
        Store.updateTicket(
            row.id,
            status = TicketStatus.CANCELLED.frontendCode,
            completedAt = now,
            clearWindow = true,
            clearTimes = row.status == TicketStatus.CALLED.frontendCode,
        )
        pending.remove(row.toPending())
        row.windowId?.let { wid ->
            windowOrNull(wid)?.let { recomputeWindowStatus(it) }
        }
        val client = Store.getTicket(row.id)!!.toClient()
        logEvent("cancel", "Талон ${client.ticketNumber} отменён клиентом", "neutral")
        broadcast()
        client
    }

    // ------------------------------------------------------------------
    // id-based convenience operations (REST layer)
    // ------------------------------------------------------------------

    override suspend fun callNext(windowId: String): Client? =
        windowOrNull(windowId)?.let { consumeNext(it) }

    override suspend fun startService(windowId: String): Client? =
        windowOrNull(windowId)?.let { startService(it) }

    override suspend fun skipClient(windowId: String): Client? =
        windowOrNull(windowId)?.let { skipClient(it) }

    override suspend fun completeService(windowId: String, result: String): Client? =
        windowOrNull(windowId)?.let { completeService(it, result) }

    // ------------------------------------------------------------------
    // window admin
    // ------------------------------------------------------------------

    override suspend fun setWindowStatus(windowId: String, status: WindowStatus): ServiceWindow? = mutex.withLock {
        val w = windowOrNull(windowId) ?: return null
        w.status = status
        persistWindow(w)
        val tone = when (status) {
            WindowStatus.ERROR -> "error"
            WindowStatus.ON_BREAK -> "neutral"
            else -> "info"
        }
        logEvent("window", "Окно ${w.number} переведено в статус ${status.frontendCode}", tone)
        broadcast()
        w
    }

    override suspend fun claimWindow(windowId: String, operatorName: String): ServiceWindow? = mutex.withLock {
        val w = windowOrNull(windowId) ?: return null
        if (w.status == WindowStatus.ON_BREAK || w.status == WindowStatus.ERROR || w.occupiedBy != null) return null
        w.occupiedBy = operatorName
        w.operatorName = operatorName
        w.status = WindowStatus.BUSY
        persistWindow(w)
        logEvent("window", "Окно ${w.number} занято: $operatorName", "info")
        broadcast()
        w
    }

    override suspend fun releaseWindow(windowId: String): ServiceWindow? = mutex.withLock {
        val w = windowOrNull(windowId) ?: return null
        if (Store.activeTicketForWindow(w.id) != null) return null
        val name = w.operatorName ?: w.occupiedBy ?: "оператор"
        if (w.operatorName != null && w.operatorName == w.occupiedBy) w.operatorName = null
        w.occupiedBy = null
        if (w.status == WindowStatus.BUSY) w.status = WindowStatus.FREE
        persistWindow(w)
        logEvent("window", "Окно ${w.number} освобождено ($name)", "neutral")
        broadcast()
        w
    }

    override suspend fun toggleWindowBreak(window: ServiceWindow): ServiceWindow = mutex.withLock {
        window.status = when (window.status) {
            WindowStatus.ON_BREAK, WindowStatus.ERROR -> WindowStatus.FREE
            else -> WindowStatus.ON_BREAK
        }
        persistWindow(window)
        broadcast()
        window
    }

    // ------------------------------------------------------------------
    // helpers
    // ------------------------------------------------------------------

    private fun persistWindowStatus(window: ServiceWindow) = persistWindow(window)

    private fun persistWindow(w: ServiceWindow) {
        Store.upsertWindow(
            id = w.id,
            number = w.number,
            name = w.name,
            operatorName = w.operatorName,
            occupiedBy = w.occupiedBy,
            status = w.status.frontendCode,
            supportedServices = w.supportedServices?.joinToString(",") { it.code },
        )
    }

    private fun recomputeWindowStatus(window: ServiceWindow) {
        if (window.status == WindowStatus.ON_BREAK || window.status == WindowStatus.ERROR) {
            persistWindow(window)
            return
        }
        val hasActive = Store.activeTicketForWindow(window.id) != null
        window.status = if (window.occupiedBy != null || hasActive) WindowStatus.BUSY else WindowStatus.FREE
        persistWindow(window)
    }

    override fun currentClientFor(window: ServiceWindow): Client? =
        Store.activeTicketForWindow(window.id)?.toClient()

    private fun logEvent(type: String, text: String, tone: String) {
        val now = System.currentTimeMillis()
        Store.insertEvent(now, type, text, tone)
        Store.setAppCounter("event_seq", Store.appCounter("event_seq") + 1)
        bus.publishDomainEvent("log", """{"type":"$type","text":"$text","tone":"$tone","time":$now}""")
    }

    fun broadcast() {
        scope.launch { hub.broadcast(json.encodeToString(StateSnapshot.serializer(), snapshot())) }
    }

    // ------------------------------------------------------------------
    // snapshot / metrics / kafka callback
    // ------------------------------------------------------------------

    override fun snapshot(): StateSnapshot {
        val tickets = Store.allTickets().map { it.toTicketDto() }
        val windowDtos = windows.values
            .sortedBy { it.number }
            .map { w ->
                WindowDto(
                    id = w.id,
                    number = w.number,
                    name = w.name,
                    operator = w.operatorName,
                    occupiedBy = w.occupiedBy,
                    status = w.status.frontendCode,
                    services = w.supportedServices?.map { it.code },
                )
            }
        val events = Store.recentEvents(80).map { it.toDto() }
        return StateSnapshot(
            windows = windowDtos,
            tickets = tickets,
            events = events,
            counters = Store.serviceCounters(),
            ticketSeq = Store.appCounter("ticket_seq"),
            eventSeq = Store.appCounter("event_seq"),
        )
    }

    private fun TicketRow.toTicketDto() = TicketDto(
        id = id,
        ticketNumber = ticketNumber,
        serviceCode = serviceCode,
        status = status,
        clientName = customerName,
        createdAt = registeredAt,
        calledAt = calledAt,
        servedAt = servedAt,
        completedAt = completedAt,
        windowId = windowId,
        result = result,
    )

    private fun EventRow.toDto() = com.kpo.queue.dto.EventDto(
        id = "e$id",
        time = time,
        type = type,
        text = text,
        tone = tone,
    )

    override fun getRealtimeMetrics(): MetricsDto {
        val now = System.currentTimeMillis()
        val dayStart = LocalDate.now().atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli()
        val tickets = Store.allTickets()
        val registered = tickets.filter { it.status == TicketStatus.WAITING.frontendCode }
        val waits = registered.map { (now - it.registeredAt) / 1000 }
        val doneToday = tickets.filter {
            it.status == TicketStatus.COMPLETED.frontendCode && (it.completedAt ?: 0) >= dayStart
        }
        val services = doneToday
            .filter { it.servedAt != null && it.completedAt != null }
            .map { (it.completedAt!! - it.servedAt!!) / 1000 }
        val depths = registered.groupingBy { it.serviceCode }.eachCount()
        return MetricsDto(
            waiting = registered.size,
            serving = tickets.count { it.status == TicketStatus.IN_SERVICE.frontendCode },
            called = tickets.count { it.status == TicketStatus.CALLED.frontendCode },
            completedToday = doneToday.size,
            activeWindows = windows.values.count { it.status == WindowStatus.BUSY },
            freeWindows = windows.values.count { it.status == WindowStatus.FREE },
            avgWaitSeconds = if (waits.isEmpty()) 0 else waits.average().toLong(),
            maxWaitSeconds = waits.maxOrNull() ?: 0,
            avgServiceSeconds = if (services.isEmpty()) 0 else services.average().toLong(),
            queueDepthByService = depths,
        )
    }

    override fun balanceAndRoute(): Map<String, Int> {
        val depths = getRealtimeMetrics().queueDepthByService
        if (depths.isNotEmpty()) {
            log.debug("Queue depths: {}", depths)
        }
        return depths
    }

    /** Kafka consumer callback: ensure Kafka-delivered tickets enter the pending buffer. */
    fun onKafkaTicket(event: com.kpo.queue.kafka.TicketEvent) {
        val row = Store.getTicket(event.id) ?: return
        if (row.status == TicketStatus.WAITING.frontendCode) {
            pending.add(row.toPending())
        }
    }

    // ------------------------------------------------------------------
    // demo seeding
    // ------------------------------------------------------------------

    override suspend fun simulateClient(): Client {
        val category = ServiceCategory.entries.random()
        return registerClient(category.code, null)
    }

    override suspend fun resetDemo() {
        mutex.withLock {
            withContext(Dispatchers.IO) {
                Store.clearAll()
                windows.clear()
                pending.clear()
                seedDemo()
            }
            broadcast()
        }
    }

    private fun seedDemo() {
        val now = System.currentTimeMillis()
        val ago = { min: Int -> now - min * 60_000L }

        // Windows (mirrors frontend mock)
        listOf(
            Triple("W1", 1, "Окно 1"),
            Triple("W2", 2, "Окно 2"),
            Triple("W3", 3, "Окно 3"),
            Triple("W4", 4, "Окно 4"),
        ).forEach { (id, num, name) ->
            val (op, occ, st) = when (id) {
                "W1" -> Triple("Анна Ковалёва", "Анна Ковалёва", WindowStatus.BUSY)
                "W2" -> Triple("Игорь Смирнов", "Игорь Смирнов", WindowStatus.BUSY)
                "W4" -> Triple("Сергей Лебедев", "Сергей Лебедев", WindowStatus.ON_BREAK)
                else -> Triple<String?, String?, WindowStatus>(null, null, WindowStatus.FREE)
            }
            val w = ServiceWindow(id, num, name, op, occ, st, null, this)
            windows[id] = w
            persistWindow(w)
        }

        // Per-service counters (frontend mock baseline)
        mapOf(
            "DEPOSITS" to 111, "CREDITS" to 122, "CARDS" to 82, "MORTGAGE" to 42,
            "SAFE_BOXES" to 24, "PAYMENTS" to 96, "CASH" to 62, "TRANSFERS" to 34, "EXCHANGE" to 13,
        ).forEach { (code, seq) -> Store.setServiceCounter(code, seq) }
        Store.setAppCounter("ticket_seq", 100)
        Store.setAppCounter("event_seq", 100)

        var nameIdx = 0
        fun nextName(): String = clientNames[nameIdx++ % clientNames.size]

        data class Seed(
            val id: String, val num: String, val code: String, val status: String,
            val created: Long, val called: Long?, val served: Long?, val completed: Long?,
            val window: String?, val result: String?, val name: String?,
        )

        val seeds = listOf(
            Seed("t1", "B-118", "CREDITS", "SERVING", ago(34), ago(7), ago(5), null, "W1", null, "Мария К."),
            Seed("t2", "F-087", "PAYMENTS", "CALLED", ago(19), ago(2), null, null, "W2", null, "Дмитрий С."),
            Seed("t3", "A-102", "DEPOSITS", "REGISTERED", ago(24), null, null, null, null, null, null),
            Seed("t4", "A-110", "DEPOSITS", "REGISTERED", ago(11), null, null, null, null, null, null),
            Seed("t5", "B-121", "CREDITS", "REGISTERED", ago(16), null, null, null, null, null, null),
            Seed("t6", "C-076", "CARDS", "REGISTERED", ago(21), null, null, null, null, null, null),
            Seed("t7", "C-081", "CARDS", "REGISTERED", ago(9), null, null, null, null, null, null),
            Seed("t8", "D-041", "MORTGAGE", "REGISTERED", ago(28), null, null, null, null, null, null),
            Seed("t9", "E-023", "SAFE_BOXES", "REGISTERED", ago(14), null, null, null, null, null, null),
            Seed("t10", "F-090", "PAYMENTS", "REGISTERED", ago(6), null, null, null, null, null, null),
            Seed("t11", "F-095", "PAYMENTS", "REGISTERED", ago(3), null, null, null, null, null, null),
            Seed("t12", "G-058", "CASH", "REGISTERED", ago(17), null, null, null, null, null, null),
            Seed("t13", "G-061", "CASH", "REGISTERED", ago(8), null, null, null, null, null, null),
            Seed("t14", "H-033", "TRANSFERS", "REGISTERED", ago(12), null, null, null, null, null, null),
            Seed("t15", "I-012", "EXCHANGE", "REGISTERED", ago(5), null, null, null, null, null, null),
            Seed("t16", "A-099", "DEPOSITS", "COMPLETED", ago(52), ago(40), ago(38), ago(30), "W3", "SUCCESS", null),
            Seed("t17", "C-070", "CARDS", "COMPLETED", ago(61), ago(49), ago(47), ago(37), "W1", "SUCCESS", null),
            Seed("t18", "F-082", "PAYMENTS", "COMPLETED", ago(44), ago(35), ago(33), ago(26), "W2", "SUCCESS", null),
            Seed("t19", "G-055", "CASH", "COMPLETED", ago(70), ago(58), ago(56), ago(47), "W3", "SUCCESS", null),
            Seed("t20", "H-029", "TRANSFERS", "COMPLETED", ago(55), ago(44), ago(42), ago(34), "W1", "ERROR", "Павел Ж."),
            Seed("t21", "I-009", "EXCHANGE", "COMPLETED", ago(38), ago(30), ago(28), ago(22), "W2", "SUCCESS", null),
            Seed("t22", "B-112", "CREDITS", "COMPLETED", ago(48), ago(36), ago(34), ago(22), "W3", "SUCCESS", null),
            Seed("t23", "D-038", "MORTGAGE", "COMPLETED", ago(80), ago(62), ago(58), ago(38), "W1", "SUCCESS", null),
        )

        for (s in seeds) {
            val name = s.name ?: nextName()
            Store.insertTicket(
                id = s.id,
                ticketNumber = s.num,
                serviceCode = s.code,
                customerName = name,
                status = s.status,
                registeredAt = s.created,
                calledAt = s.called,
                servedAt = s.served,
                completedAt = s.completed,
                windowId = s.window,
                result = s.result,
            )
            if (s.status == TicketStatus.WAITING.frontendCode) {
                pending.add(PendingTicket(s.id, s.code, s.created))
                // Republish to Kafka so the broker state mirrors the DB.
                Store.getTicket(s.id)?.toClient()?.let { client ->
                    client.publishToQueue(bus)
                }
            }
        }

        // Service logs for completed demo tickets
        seeds.filter { it.status == "COMPLETED" }.forEach { s ->
            val started = s.served ?: s.called ?: s.created
            val done = s.completed ?: now
            Store.insertServiceLog(s.id, s.window ?: "W1", started, done, ((done - started) / 1000).toInt(), s.result ?: "SUCCESS")
        }

        // Seed activity events
        listOf(
            Quad("call", "Талон F-087 вызван на окно 2", "info", ago(2)),
            Quad("complete", "Талон I-009 завершён на окне 2", "free", ago(5)),
            Quad("registration", "Зарегистрирован талон I-012 (Обмен валюты)", "neutral", ago(8)),
            Quad("start", "Начато обслуживание B-118 на окне 1", "busy", ago(11)),
            Quad("registration", "Зарегистрирован талон G-061 (Наличные)", "neutral", ago(14)),
            Quad("error", "Талон H-029 завершён с ошибкой на окне 1", "error", ago(17)),
        ).forEach { Store.insertEvent(it.time, it.type, it.text, it.tone) }
    }

    private data class Quad(val type: String, val text: String, val tone: String, val time: Long)
}
