package com.kpo.queue.domain

import com.kpo.queue.dto.MetricsDto
import com.kpo.queue.dto.StateSnapshot

/**
 * Central queue orchestrator: registers clients, routes them through
 * Kafka-backed per-category topics to [ServiceWindow] instances, persists
 * state and exposes realtime snapshots/metrics.
 */
interface QueueDispatcher {
    suspend fun initialize()
    suspend fun registerClient(serviceCode: String, clientName: String? = null): Client
    suspend fun simulateClient(): Client
    suspend fun resetDemo()

    // window-facing operations
    suspend fun consumeNext(window: ServiceWindow): Client?
    suspend fun startService(window: ServiceWindow): Client?
    suspend fun skipClient(window: ServiceWindow): Client?
    suspend fun completeService(window: ServiceWindow, result: String): Client?
    suspend fun cancelClient(ticketId: String): Client?

    // id-based convenience operations used by REST routes
    suspend fun callNext(windowId: String): Client?
    suspend fun startService(windowId: String): Client?
    suspend fun skipClient(windowId: String): Client?
    suspend fun completeService(windowId: String, result: String): Client?
    suspend fun setWindowStatus(windowId: String, status: WindowStatus): ServiceWindow?
    suspend fun claimWindow(windowId: String, operatorName: String): ServiceWindow?
    suspend fun releaseWindow(windowId: String): ServiceWindow?
    suspend fun toggleWindowBreak(window: ServiceWindow): ServiceWindow

    fun currentClientFor(window: ServiceWindow): Client?
    fun snapshot(): StateSnapshot
    fun getRealtimeMetrics(): MetricsDto
    fun balanceAndRoute(): Map<String, Int>
}
