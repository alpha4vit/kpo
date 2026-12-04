package com.kpo.queue.domain

/**
 * Domain entity: a service window (bank counter) that consumes clients
 * from the queue, serves them and reports lifecycle events.
 *
 * All state is persisted in PostgreSQL; Kafka consumption and offset
 * commits are coordinated by [QueueDispatcher].
 */
class ServiceWindow(
    val id: String,
    val number: Int,
    val name: String,
    var operatorName: String?,
    var occupiedBy: String?,
    var status: WindowStatus,
    val supportedServices: Set<ServiceCategory>?,
    private val dispatcher: QueueDispatcher,
) {
    /** The client currently assigned to this window, if any. */
    val currentClient: Client?
        get() = dispatcher.currentClientFor(this)

    /** Consumes the next matching client from the queue (Kafka-backed). */
    suspend fun consumeNextClient(): Client? = dispatcher.consumeNext(this)

    /** Marks the current client as having arrived and starts service. */
    suspend fun startService(): Client? = dispatcher.startService(this)

    /** Returns the currently called client back to the queue. */
    suspend fun returnToQueue(): Client? = dispatcher.skipClient(this)

    /** Completes service for the current client with the given result. */
    suspend fun completeService(result: String = "SUCCESS"): Client? =
        dispatcher.completeService(this, result)

    /** Toggles the window break state. */
    suspend fun toggleBreak(): ServiceWindow = dispatcher.toggleWindowBreak(this)
}
