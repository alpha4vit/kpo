package com.kpo.queue.dto

import kotlinx.serialization.Serializable

/** Exact shape consumed by the frontend `queueStore` snapshot. */
@Serializable
data class StateSnapshot(
    val windows: List<WindowDto>,
    val tickets: List<TicketDto>,
    val events: List<EventDto>,
    val counters: Map<String, Int>,
    val ticketSeq: Long,
    val eventSeq: Long,
)

@Serializable
data class WindowDto(
    val id: String,
    val number: Int,
    val name: String,
    val operator: String?,
    val occupiedBy: String?,
    val status: String,
    val services: List<String>?,
)

@Serializable
data class TicketDto(
    val id: String,
    val ticketNumber: String,
    val serviceCode: String,
    val status: String,
    val clientName: String,
    val createdAt: Long,
    val calledAt: Long?,
    val servedAt: Long?,
    val completedAt: Long?,
    val windowId: String?,
    val result: String?,
)

@Serializable
data class EventDto(
    val id: String,
    val time: Long,
    val type: String,
    val text: String,
    val tone: String,
)

@Serializable
data class ServiceDto(
    val code: String,
    val title: String,
    val short: String,
    val description: String,
    val avgMinutes: Int,
    val icon: String,
)

/** Standard mutation response: affected entity (optional) + fresh snapshot. */
@Serializable
data class ApiResponse(
    val result: kotlinx.serialization.json.JsonElement? = null,
    val state: StateSnapshot,
)

@Serializable
data class TicketRequest(
    val serviceCode: String? = null,
    val service: String? = null,
    val clientName: String? = null,
)

@Serializable
data class OperatorRequest(val operatorName: String? = null)

@Serializable
data class StatusRequest(val status: String)

@Serializable
data class CompleteRequest(val result: String? = null)

@Serializable
data class MetricsDto(
    val waiting: Int,
    val serving: Int,
    val called: Int,
    val completedToday: Int,
    val activeWindows: Int,
    val freeWindows: Int,
    val avgWaitSeconds: Long,
    val maxWaitSeconds: Long,
    val avgServiceSeconds: Long,
    val queueDepthByService: Map<String, Int>,
)
