package com.kpo.queue.domain

import com.kpo.queue.kafka.QueueEventBus
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import java.time.Instant

/**
 * Domain entity: a client waiting for / receiving bank service.
 * A Client is persisted in PostgreSQL and published as a JSON event
 * to the Kafka topic of its [serviceCategory].
 */
data class Client(
    val id: String,
    val ticketNumber: String,
    val customerName: String,
    val serviceCategory: ServiceCategory,
    val registeredAt: Instant,
    var status: TicketStatus = TicketStatus.WAITING,
    var calledAt: Instant? = null,
    var servedAt: Instant? = null,
    var completedAt: Instant? = null,
    var windowId: String? = null,
    var result: String? = null,
) {
    /** Serializes the registration into the Kafka event payload. */
    fun toEventMessage(): String = buildJsonObject {
        put("id", id)
        put("ticketNumber", ticketNumber)
        put("customerName", customerName)
        put("serviceCategory", serviceCategory.code)
        put("registeredAt", registeredAt.toEpochMilli())
        put("status", status.frontendCode)
    }.toString()

    /** Publishes this client to the Kafka topic of its service category. */
    fun publishToQueue(bus: QueueEventBus) = bus.publishTicket(this)
}
