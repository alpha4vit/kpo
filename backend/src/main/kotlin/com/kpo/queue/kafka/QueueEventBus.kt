package com.kpo.queue.kafka

import com.kpo.queue.domain.Client
import com.kpo.queue.domain.ServiceCategory
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import org.apache.kafka.clients.consumer.ConsumerConfig
import org.apache.kafka.clients.consumer.ConsumerRecord
import org.apache.kafka.clients.consumer.KafkaConsumer
import org.apache.kafka.clients.producer.KafkaProducer
import org.apache.kafka.clients.producer.ProducerConfig
import org.apache.kafka.clients.producer.ProducerRecord
import org.apache.kafka.common.TopicPartition
import org.apache.kafka.common.serialization.StringDeserializer
import org.apache.kafka.common.serialization.StringSerializer
import org.slf4j.LoggerFactory
import java.time.Duration
import java.util.UUID
import kotlin.text.Regex

/** Payload published to `queue.tickets.<CATEGORY>` topics. */
@Serializable
data class TicketEvent(
    val id: String,
    val ticketNumber: String,
    val customerName: String,
    val serviceCategory: String,
    val registeredAt: Long,
    val status: String,
)

/** A waiting ticket reference kept in the dispatcher's pending buffer. */
data class PendingTicket(
    val ticketId: String,
    val serviceCode: String,
    val registeredAt: Long,
) : Comparable<PendingTicket> {
    override fun compareTo(other: PendingTicket): Int {
        val byTime = registeredAt.compareTo(other.registeredAt)
        return if (byTime != 0) byTime else ticketId.compareTo(other.ticketId)
    }
}

/**
 * Kafka transport for the queue:
 *  - producer publishes ticket registration events to per-category topics
 *    (`queue.tickets.DEPOSITS`, ...) and lifecycle events to `queue.events`;
 *  - a single consumer (group `queue-dispatcher`) reads all ticket topics and
 *    feeds the dispatcher's pending buffer, committing offsets after each poll.
 */
class QueueEventBus(
    private val bootstrapServers: String,
    private val onTicketEvent: (TicketEvent) -> Unit,
) {
    private val log = LoggerFactory.getLogger(QueueEventBus::class.java)
    private val json = Json { ignoreUnknownKeys = true }

    val enabled: Boolean
        get() = producer != null

    private val producer: KafkaProducer<String, String>?
    private var consumer: KafkaConsumer<String, String>? = null
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    init {
        producer = try {
            KafkaProducer<String, String>(
                mapOf(
                    ProducerConfig.BOOTSTRAP_SERVERS_CONFIG to bootstrapServers,
                    ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG to StringSerializer::class.java.name,
                    ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG to StringSerializer::class.java.name,
                    ProducerConfig.ACKS_CONFIG to "all",
                    ProducerConfig.CLIENT_ID_CONFIG to "queue-dispatcher-producer",
                )
            )
        } catch (e: Exception) {
            log.warn("Kafka producer unavailable ($bootstrapServers): ${e.message}. Running without broker.")
            null
        }
    }

    fun publishTicket(client: Client) {
        val p = producer ?: return
        val record = ProducerRecord(client.serviceCategory.topic, client.ticketNumber, client.toEventMessage())
        p.send(record) { _, ex ->
            if (ex != null) log.warn("Failed to publish {} to {}: {}", client.ticketNumber, client.serviceCategory.topic, ex.message)
        }
    }

    /** Publishes a lifecycle/domain event to the `queue.events` topic. */
    fun publishDomainEvent(type: String, payload: String) {
        val p = producer ?: return
        p.send(ProducerRecord(EVENTS_TOPIC, UUID.randomUUID().toString(), """{"type":"$type","payload":${payload}}""")) { _, ex ->
            if (ex != null) log.warn("Failed to publish domain event: {}", ex.message)
        }
    }

    /** Starts the consumer loop that feeds [onTicketEvent] and commits offsets. */
    fun startConsumer() {
        if (producer == null) return
        scope.launch {
            while (isActive) {
                try {
                    val c = ensureConsumer()
                    val records = c.poll(Duration.ofMillis(500))
                    for (rec in records) handleRecord(rec)
                    if (!records.isEmpty()) {
                        // Commit offsets (ACK) for all polled partitions.
                        val offsets = mutableMapOf<TopicPartition, org.apache.kafka.clients.consumer.OffsetAndMetadata>()
                        for (r in records) {
                            val tp = TopicPartition(r.topic(), r.partition())
                            val next = r.offset() + 1
                            if (next > (offsets[tp]?.offset() ?: -1L)) {
                                offsets[tp] = org.apache.kafka.clients.consumer.OffsetAndMetadata(next)
                            }
                        }
                        c.commitSync(offsets)
                    }
                } catch (e: Exception) {
                    log.warn("Kafka consumer error: ${e.message}; retrying in 2s")
                    delay(2000)
                    runCatching { consumer?.close() }
                    consumer = null
                }
            }
        }
    }

    private fun ensureConsumer(): KafkaConsumer<String, String> {
        consumer?.let { return it }
        val c = KafkaConsumer<String, String>(
            mapOf(
                ConsumerConfig.BOOTSTRAP_SERVERS_CONFIG to bootstrapServers,
                ConsumerConfig.GROUP_ID_CONFIG to CONSUMER_GROUP,
                ConsumerConfig.KEY_DESERIALIZER_CLASS_CONFIG to StringDeserializer::class.java.name,
                ConsumerConfig.VALUE_DESERIALIZER_CLASS_CONFIG to StringDeserializer::class.java.name,
                ConsumerConfig.AUTO_OFFSET_RESET_CONFIG to "earliest",
                ConsumerConfig.ENABLE_AUTO_COMMIT_CONFIG to false,
                ConsumerConfig.CLIENT_ID_CONFIG to "queue-dispatcher-consumer",
            )
        )
        c.subscribe(java.util.regex.Pattern.compile(TICKETS_REGEX))
        consumer = c
        log.info("Kafka consumer subscribed to {} @ {}", TICKETS_REGEX, bootstrapServers)
        return c
    }

    private fun handleRecord(rec: ConsumerRecord<String, String>) {
        if (!rec.topic().startsWith(TICKETS_PREFIX)) return
        try {
            val event = json.decodeFromString<TicketEvent>(rec.value())
            onTicketEvent(event)
        } catch (e: Exception) {
            log.warn("Skipping malformed record {}@{}:{}: {}", rec.topic(), rec.partition(), rec.offset(), e.message)
        }
    }

    fun close() {
        runCatching { producer?.close() }
        runCatching { consumer?.close() }
    }

    companion object {
        const val TICKETS_PREFIX = "queue.tickets."
        const val EVENTS_TOPIC = "queue.events"
        const val CONSUMER_GROUP = "queue-dispatcher"
        const val TICKETS_REGEX = "queue\\.tickets\\..*"
    }
}
