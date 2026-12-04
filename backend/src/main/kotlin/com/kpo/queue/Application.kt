package com.kpo.queue

import com.kpo.queue.db.Database
import com.kpo.queue.dispatcher.QueueDispatcherImpl
import com.kpo.queue.domain.QueueDispatcher
import com.kpo.queue.kafka.QueueEventBus
import com.kpo.queue.routes.queueRoutes
import com.kpo.queue.ws.QueueWebSocketHub
import io.ktor.http.*
import io.ktor.serialization.kotlinx.json.*
import io.ktor.server.application.*
import io.ktor.server.engine.*
import io.ktor.server.netty.*
import io.ktor.server.response.respondText
import io.ktor.server.plugins.contentnegotiation.*
import io.ktor.server.plugins.cors.routing.*
import io.ktor.server.plugins.statuspages.*
import io.ktor.server.websocket.*
import io.ktor.websocket.*
import kotlinx.coroutines.runBlocking
import org.slf4j.LoggerFactory
import kotlin.time.Duration.Companion.seconds

private val appLog = LoggerFactory.getLogger("Application")

fun main() {
    val port = System.getenv("PORT")?.toIntOrNull() ?: 8080
    embeddedServer(Netty, port = port, host = "0.0.0.0", module = Application::module)
        .start(wait = true)
}

fun Application.module() {
    install(ContentNegotiation) { json() }

    install(CORS) {
        anyHost() // demo: allow any origin for local development
        allowHeader(HttpHeaders.ContentType)
        allowHeader(HttpHeaders.Authorization)
        allowNonSimpleContentTypes = true
    }

    install(WebSockets) {
        pingPeriod = 20.seconds
        timeout = 60.seconds
        maxFrameSize = Long.MAX_VALUE
    }

    install(StatusPages) {
        exception<Throwable> { call, cause ->
            appLog.error("Unhandled error", cause)
            call.respondText(
                cause.message ?: "internal error",
                ContentType.Text.Plain,
                HttpStatusCode.InternalServerError,
            )
        }
    }

    // Infrastructure: PostgreSQL (Flyway + Exposed) and Kafka.
    Database.init()
    val hub = QueueWebSocketHub()
    val kafkaBootstrap = System.getenv("KAFKA_BOOTSTRAP") ?: "localhost:9092"
    lateinit var impl: QueueDispatcherImpl
    val bus = QueueEventBus(kafkaBootstrap) { event -> impl.onKafkaTicket(event) }
    impl = QueueDispatcherImpl(bus, hub)
    val dispatcher: QueueDispatcher = impl

    runBlocking { dispatcher.initialize() }

    queueRoutes(dispatcher, hub)
    appLog.info("KPO Queue backend started")
}
