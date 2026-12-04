package com.kpo.queue.routes

import com.kpo.queue.domain.Client
import com.kpo.queue.domain.QueueDispatcher
import com.kpo.queue.domain.ServiceCategory
import com.kpo.queue.domain.ServiceWindow
import com.kpo.queue.domain.WindowStatus
import com.kpo.queue.dto.ApiResponse
import com.kpo.queue.dto.CompleteRequest
import com.kpo.queue.dto.OperatorRequest
import com.kpo.queue.dto.ServiceDto
import com.kpo.queue.dto.StateSnapshot
import com.kpo.queue.dto.StatusRequest
import com.kpo.queue.dto.TicketDto
import com.kpo.queue.dto.TicketRequest
import com.kpo.queue.dto.WindowDto
import com.kpo.queue.ws.QueueWebSocketHub
import io.ktor.http.*
import io.ktor.server.application.*
import io.ktor.server.request.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import io.ktor.server.websocket.*
import io.ktor.websocket.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.encodeToJsonElement
import org.slf4j.LoggerFactory

private val log = LoggerFactory.getLogger("Routes")
private val json = Json { ignoreUnknownKeys = true }

private suspend fun ApplicationCall.respondApi(
    dispatcher: QueueDispatcher,
    result: JsonElement?,
) {
    val state = withContext(Dispatchers.IO) { dispatcher.snapshot() }
    respond(ApiResponse(result = result, state = state))
}

private fun Client.toDto() = TicketDto(
    id = id,
    ticketNumber = ticketNumber,
    serviceCode = serviceCategory.code,
    status = status.frontendCode,
    clientName = customerName,
    createdAt = registeredAt.toEpochMilli(),
    calledAt = calledAt?.toEpochMilli(),
    servedAt = servedAt?.toEpochMilli(),
    completedAt = completedAt?.toEpochMilli(),
    windowId = windowId,
    result = result,
)

private fun ServiceWindow.toDto() = WindowDto(
    id = id,
    number = number,
    name = name,
    operator = operatorName,
    occupiedBy = occupiedBy,
    status = status.frontendCode,
    services = supportedServices?.map { it.code },
)

fun Application.queueRoutes(dispatcher: QueueDispatcher, hub: QueueWebSocketHub) {

    suspend fun snapshot(): StateSnapshot = withContext(Dispatchers.IO) { dispatcher.snapshot() }

    routing {
        route("/api") {
            get("/services") {
                call.respond(
                    ServiceCategory.entries.map {
                        ServiceDto(it.code, it.title, it.short, it.description, it.avgMinutes, it.icon)
                    }
                )
            }

            get("/state") {
                call.respond(snapshot())
            }

            get("/metrics") {
                call.respond(withContext(Dispatchers.IO) { dispatcher.getRealtimeMetrics() })
            }

            post("/tickets") {
                val req = call.receive<TicketRequest>()
                val code = req.serviceCode ?: req.service
                if (code == null) {
                    call.respond(HttpStatusCode.BadRequest, "serviceCode required")
                    return@post
                }
                try {
                    val client = dispatcher.registerClient(code, req.clientName)
                    call.respondApi(dispatcher, json.encodeToJsonElement(client.toDto()))
                } catch (e: IllegalArgumentException) {
                    call.respond(HttpStatusCode.BadRequest, e.message ?: "bad request")
                }
            }

            post("/tickets/{id}/cancel") {
                val id = call.parameters["id"] ?: return@post call.respond(HttpStatusCode.BadRequest)
                val client = dispatcher.cancelClient(id)
                call.respondApi(dispatcher, client?.let { json.encodeToJsonElement(it.toDto()) })
            }

            post("/windows/{id}/call-next") {
                val id = call.parameters["id"] ?: return@post call.respond(HttpStatusCode.BadRequest)
                val client = dispatcher.callNext(id)
                call.respondApi(dispatcher, client?.let { json.encodeToJsonElement(it.toDto()) })
            }

            post("/windows/{id}/start") {
                val id = call.parameters["id"] ?: return@post call.respond(HttpStatusCode.BadRequest)
                val client = dispatcher.startService(id)
                call.respondApi(dispatcher, client?.let { json.encodeToJsonElement(it.toDto()) })
            }

            post("/windows/{id}/skip") {
                val id = call.parameters["id"] ?: return@post call.respond(HttpStatusCode.BadRequest)
                val client = dispatcher.skipClient(id)
                call.respondApi(dispatcher, client?.let { json.encodeToJsonElement(it.toDto()) })
            }

            post("/windows/{id}/complete") {
                val id = call.parameters["id"] ?: return@post call.respond(HttpStatusCode.BadRequest)
                val req = runCatching { call.receive<CompleteRequest>() }.getOrNull()
                val result = req?.result?.uppercase() ?: "SUCCESS"
                val client = dispatcher.completeService(id, result)
                call.respondApi(dispatcher, client?.let { json.encodeToJsonElement(it.toDto()) })
            }

            post("/windows/{id}/status") {
                val id = call.parameters["id"] ?: return@post call.respond(HttpStatusCode.BadRequest)
                val req = call.receive<StatusRequest>()
                val status = WindowStatus.fromFrontend(req.status)
                if (status == null) {
                    call.respond(HttpStatusCode.BadRequest, "unknown status")
                    return@post
                }
                val window = dispatcher.setWindowStatus(id, status)
                call.respondApi(dispatcher, window?.let { json.encodeToJsonElement(it.toDto()) })
            }

            post("/windows/{id}/claim") {
                val id = call.parameters["id"] ?: return@post call.respond(HttpStatusCode.BadRequest)
                val req = runCatching { call.receive<OperatorRequest>() }.getOrNull()
                val name = req?.operatorName?.ifBlank { null } ?: "Оператор"
                val window = dispatcher.claimWindow(id, name)
                call.respondApi(dispatcher, window?.let { json.encodeToJsonElement(it.toDto()) })
            }

            post("/windows/{id}/release") {
                val id = call.parameters["id"] ?: return@post call.respond(HttpStatusCode.BadRequest)
                val window = dispatcher.releaseWindow(id)
                call.respondApi(dispatcher, window?.let { json.encodeToJsonElement(it.toDto()) })
            }

            post("/simulate") {
                val client = dispatcher.simulateClient()
                call.respondApi(dispatcher, json.encodeToJsonElement(client.toDto()))
            }

            post("/reset") {
                dispatcher.resetDemo()
                call.respondApi(dispatcher, null)
            }
        }

        webSocket("/ws/queue") {
            hub.register(this)
            try {
                // Push the current snapshot immediately on connect.
                send(Frame.Text(json.encodeToString(StateSnapshot.serializer(), dispatcher.snapshot())))
                for (frame in incoming) {
                    if (frame is Frame.Close) break
                    // Client messages are ignored; state is server-driven.
                }
            } catch (e: Exception) {
                log.debug("WS session ended: {}", e.message)
            } finally {
                hub.unregister(this)
            }
        }
    }
}
