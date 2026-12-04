package com.kpo.queue.db

import com.kpo.queue.domain.ServiceCategory
import com.kpo.queue.domain.TicketStatus
import com.kpo.queue.domain.WindowStatus
import org.jetbrains.exposed.sql.*
import org.jetbrains.exposed.sql.transactions.transaction
import java.time.Instant

/** Row representations used inside transactions. */
data class TicketRow(
    val id: String,
    val ticketNumber: String,
    val serviceCode: String,
    val customerName: String,
    val status: String,
    val registeredAt: Long,
    val calledAt: Long?,
    val servedAt: Long?,
    val completedAt: Long?,
    val windowId: String?,
    val result: String?,
)

data class EventRow(val id: Long, val time: Long, val type: String, val text: String, val tone: String)

data class WindowRow(
    val id: String,
    val number: Int,
    val name: String,
    val operatorName: String?,
    val occupiedBy: String?,
    val status: String,
    val supportedServices: String?,
)

object Store {

    // ---------- counters ----------

    fun nextAppCounter(key: String): Long = transaction {
        val row = AppCounters.selectAll().where { AppCounters.key eq key }.singleOrNull()
        val next = (row?.get(AppCounters.value) ?: 0L) + 1
        if (row == null) {
            AppCounters.insert { it[AppCounters.key] = key; it[value] = next }
        } else {
            AppCounters.update({ AppCounters.key eq key }) { it[value] = next }
        }
        next
    }

    fun setAppCounter(key: String, value: Long) = transaction {
        val exists = AppCounters.selectAll().where { AppCounters.key eq key }.any()
        if (exists) {
            AppCounters.update({ AppCounters.key eq key }) { it[AppCounters.value] = value }
        } else {
            AppCounters.insert { it[AppCounters.key] = key; it[AppCounters.value] = value }
        }
    }

    fun appCounter(key: String): Long = transaction {
        AppCounters.selectAll().where { AppCounters.key eq key }.singleOrNull()?.get(AppCounters.value) ?: 0L
    }

    /** Atomically increments the per-service ticket sequence and returns "LETTER-NNN". */
    fun nextTicketNumber(service: ServiceCategory): String = transaction {
        val row = ServiceCounters.selectAll().where { ServiceCounters.serviceCode eq service.code }.singleOrNull()
        val next = (row?.get(ServiceCounters.lastSeq) ?: serviceSeedSeq(service)) + 1
        if (row == null) {
            ServiceCounters.insert {
                it[serviceCode] = service.code
                it[lastSeq] = next
            }
        } else {
            ServiceCounters.update({ ServiceCounters.serviceCode eq service.code }) { it[lastSeq] = next }
        }
        "${service.letter}-${next.toString().padStart(3, '0')}"
    }

    /** Demo baseline sequence per category (matches frontend mock counters). */
    private fun serviceSeedSeq(service: ServiceCategory): Int = when (service) {
        ServiceCategory.DEPOSITS -> 111
        ServiceCategory.CREDITS -> 122
        ServiceCategory.CARDS -> 82
        ServiceCategory.MORTGAGE -> 42
        ServiceCategory.SAFE_BOXES -> 24
        ServiceCategory.PAYMENTS -> 96
        ServiceCategory.CASH -> 62
        ServiceCategory.TRANSFERS -> 34
        ServiceCategory.EXCHANGE -> 13
    }

    fun serviceCounters(): Map<String, Int> = transaction {
        ServiceCounters.selectAll().associate { it[ServiceCounters.serviceCode] to it[ServiceCounters.lastSeq] }
    }

    fun setServiceCounter(code: String, seq: Int) = transaction {
        val exists = ServiceCounters.selectAll().where { ServiceCounters.serviceCode eq code }.any()
        if (exists) {
            ServiceCounters.update({ ServiceCounters.serviceCode eq code }) { it[lastSeq] = seq }
        } else {
            ServiceCounters.insert { it[serviceCode] = code; it[lastSeq] = seq }
        }
    }

    // ---------- tickets ----------

    private fun ResultRow.toTicketRow() = TicketRow(
        id = this[Tickets.id],
        ticketNumber = this[Tickets.ticketNumber],
        serviceCode = this[Tickets.serviceCode],
        customerName = this[Tickets.customerName],
        status = this[Tickets.status],
        registeredAt = this[Tickets.registeredAt],
        calledAt = this[Tickets.calledAt],
        servedAt = this[Tickets.servedAt],
        completedAt = this[Tickets.completedAt],
        windowId = this[Tickets.windowId],
        result = this[Tickets.result],
    )

    fun insertTicket(
        id: String,
        ticketNumber: String,
        serviceCode: String,
        customerName: String,
        status: String,
        registeredAt: Long,
        calledAt: Long? = null,
        servedAt: Long? = null,
        completedAt: Long? = null,
        windowId: String? = null,
        result: String? = null,
    ) = transaction {
        Tickets.insert {
            it[Tickets.id] = id
            it[Tickets.ticketNumber] = ticketNumber
            it[Tickets.serviceCode] = serviceCode
            it[Tickets.customerName] = customerName
            it[Tickets.status] = status
            it[Tickets.registeredAt] = registeredAt
            it[Tickets.calledAt] = calledAt
            it[Tickets.servedAt] = servedAt
            it[Tickets.completedAt] = completedAt
            it[Tickets.windowId] = windowId
            it[Tickets.result] = result
        }
    }

    fun getTicket(id: String): TicketRow? = transaction {
        Tickets.selectAll().where { Tickets.id eq id }.singleOrNull()?.toTicketRow()
    }

    fun allTickets(): List<TicketRow> = transaction {
        Tickets.selectAll().orderBy(Tickets.registeredAt).map { it.toTicketRow() }
    }

    fun oldestWaiting(serviceCodes: Set<String>?): TicketRow? = transaction {
        Tickets.selectAll()
            .where {
                var cond = Tickets.status eq TicketStatus.WAITING.frontendCode
                if (serviceCodes != null) cond = cond and (Tickets.serviceCode inList serviceCodes)
                cond
            }
            .orderBy(Tickets.registeredAt)
            .limit(1)
            .singleOrNull()?.toTicketRow()
    }

    fun waitingTickets(): List<TicketRow> = transaction {
        Tickets.selectAll()
            .where { Tickets.status eq TicketStatus.WAITING.frontendCode }
            .orderBy(Tickets.registeredAt)
            .map { it.toTicketRow() }
    }

    fun activeTicketForWindow(windowId: String): TicketRow? = transaction {
        Tickets.selectAll()
            .where {
                (Tickets.windowId eq windowId) and
                    (Tickets.status inList listOf(TicketStatus.CALLED.frontendCode, TicketStatus.IN_SERVICE.frontendCode))
            }
            .orderBy(Tickets.calledAt)
            .firstOrNull()?.toTicketRow()
    }

    fun windowTickets(windowId: String): List<TicketRow> = transaction {
        Tickets.selectAll()
            .where {
                (Tickets.windowId eq windowId) and
                    (Tickets.status inList listOf(TicketStatus.CALLED.frontendCode, TicketStatus.IN_SERVICE.frontendCode))
            }
            .orderBy(Tickets.calledAt)
            .map { it.toTicketRow() }
    }

    fun updateTicket(
        id: String,
        status: String? = null,
        calledAt: Long? = null,
        servedAt: Long? = null,
        completedAt: Long? = null,
        windowId: String? = null,
        clearWindow: Boolean = false,
        result: String? = null,
        clearTimes: Boolean = false,
    ) = transaction {
        Tickets.update({ Tickets.id eq id }) { stmt ->
            if (clearTimes) {
                stmt[Tickets.calledAt] = null
                stmt[Tickets.servedAt] = null
                stmt[Tickets.completedAt] = null
            }
            if (status != null) stmt[Tickets.status] = status
            if (calledAt != null) stmt[Tickets.calledAt] = calledAt
            if (servedAt != null) stmt[Tickets.servedAt] = servedAt
            if (completedAt != null) stmt[Tickets.completedAt] = completedAt
            if (clearWindow) stmt[Tickets.windowId] = null else if (windowId != null) stmt[Tickets.windowId] = windowId
            if (result != null) stmt[Tickets.result] = result
        }
    }

    // ---------- windows ----------

    private fun ResultRow.toWindowRow() = WindowRow(
        id = this[Windows.id],
        number = this[Windows.number],
        name = this[Windows.name],
        operatorName = this[Windows.operatorName],
        occupiedBy = this[Windows.occupiedBy],
        status = this[Windows.status],
        supportedServices = this[Windows.supportedServices],
    )

    fun upsertWindow(
        id: String,
        number: Int,
        name: String,
        operatorName: String?,
        occupiedBy: String?,
        status: String,
        supportedServices: String?,
    ) = transaction {
        val exists = Windows.selectAll().where { Windows.id eq id }.any()
        if (exists) {
            Windows.update({ Windows.id eq id }) {
                it[Windows.number] = number
                it[Windows.name] = name
                it[Windows.operatorName] = operatorName
                it[Windows.occupiedBy] = occupiedBy
                it[Windows.status] = status
                it[Windows.supportedServices] = supportedServices
            }
        } else {
            Windows.insert {
                it[Windows.id] = id
                it[Windows.number] = number
                it[Windows.name] = name
                it[Windows.operatorName] = operatorName
                it[Windows.occupiedBy] = occupiedBy
                it[Windows.status] = status
                it[Windows.supportedServices] = supportedServices
            }
        }
    }

    fun allWindows(): List<WindowRow> = transaction {
        Windows.selectAll().orderBy(Windows.number).map { it.toWindowRow() }
    }

    fun getWindow(id: String): WindowRow? = transaction {
        Windows.selectAll().where { Windows.id eq id }.singleOrNull()?.toWindowRow()
    }

    fun updateWindow(
        id: String,
        operatorName: String? = null,
        occupiedBy: String? = null,
        clearOccupied: Boolean = false,
        status: String? = null,
        clearOperator: Boolean = false,
    ) = transaction {
        Windows.update({ Windows.id eq id }) { stmt ->
            if (operatorName != null) stmt[Windows.operatorName] = operatorName
            if (clearOperator) stmt[Windows.operatorName] = null
            if (clearOccupied) stmt[Windows.occupiedBy] = null else if (occupiedBy != null) stmt[Windows.occupiedBy] = occupiedBy
            if (status != null) stmt[Windows.status] = status
        }
    }

    // ---------- events ----------

    fun insertEvent(time: Long, type: String, text: String, tone: String): Long = transaction {
        Events.insertAndGetId {
            it[Events.time] = time
            it[Events.type] = type
            it[Events.text] = text
            it[Events.tone] = tone
        }.value
    }

    fun recentEvents(limit: Int = 80): List<EventRow> = transaction {
        Events.selectAll()
            .orderBy(Events.id, SortOrder.DESC)
            .limit(limit)
            .map { EventRow(it[Events.id].value, it[Events.time], it[Events.type], it[Events.text], it[Events.tone]) }
            .reversed()
    }

    // ---------- service logs ----------

    fun insertServiceLog(
        ticketId: String,
        windowId: String,
        startedAt: Long,
        completedAt: Long,
        durationSec: Int,
        result: String,
    ) = transaction {
        ServiceLogs.insert {
            it[ServiceLogs.ticketId] = ticketId
            it[ServiceLogs.windowId] = windowId
            it[ServiceLogs.startedAt] = startedAt
            it[ServiceLogs.completedAt] = completedAt
            it[ServiceLogs.durationSec] = durationSec
            it[ServiceLogs.result] = result
        }
    }

    // ---------- reset ----------

    fun clearAll() = transaction {
        ServiceLogs.deleteAll()
        Events.deleteAll()
        Tickets.deleteAll()
        ServiceCounters.deleteAll()
        AppCounters.deleteAll()
    }
}
