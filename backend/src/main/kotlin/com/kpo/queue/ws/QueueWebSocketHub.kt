package com.kpo.queue.ws

import io.ktor.server.websocket.*
import io.ktor.websocket.*
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import org.slf4j.LoggerFactory
import java.util.concurrent.ConcurrentHashMap

/**
 * Holds all `/ws/queue` sessions and broadcasts serialized state snapshots
 * to every connected operator screen / display board.
 */
class QueueWebSocketHub {
    private val log = LoggerFactory.getLogger(QueueWebSocketHub::class.java)
    private val sessions = ConcurrentHashMap.newKeySet<DefaultWebSocketSession>()
    private val sendMutex = Mutex()

    suspend fun register(session: DefaultWebSocketSession) {
        sessions.add(session)
        log.info("WS client connected ({} total)", sessions.size)
    }

    suspend fun unregister(session: DefaultWebSocketSession) {
        sessions.remove(session)
        log.info("WS client disconnected ({} total)", sessions.size)
    }

    suspend fun broadcast(payload: String) {
        sendMutex.withLock {
            val dead = mutableListOf<DefaultWebSocketSession>()
            for (session in sessions) {
                try {
                    session.send(Frame.Text(payload))
                } catch (e: Exception) {
                    dead.add(session)
                }
            }
            dead.forEach { sessions.remove(it) }
        }
    }
}
