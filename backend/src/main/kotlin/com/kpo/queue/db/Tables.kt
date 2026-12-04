package com.kpo.queue.db

import org.jetbrains.exposed.sql.Table
import org.jetbrains.exposed.dao.id.LongIdTable

object Tickets : Table("tickets") {
    val id = varchar("id", 64)
    val ticketNumber = varchar("ticket_number", 16)
    val serviceCode = varchar("service_code", 32)
    val customerName = varchar("customer_name", 128)
    val status = varchar("status", 16) // frontend codes: REGISTERED/CALLED/SERVING/COMPLETED/CANCELLED
    val registeredAt = long("registered_at") // epoch millis
    val calledAt = long("called_at").nullable()
    val servedAt = long("served_at").nullable()
    val completedAt = long("completed_at").nullable()
    val windowId = varchar("window_id", 8).nullable()
    val result = varchar("result", 16).nullable()

    override val primaryKey = PrimaryKey(id)
}

object Windows : Table("windows") {
    val id = varchar("id", 8) // W1..W4
    val number = integer("number")
    val name = varchar("name", 64)
    val operatorName = varchar("operator_name", 128).nullable()
    val occupiedBy = varchar("occupied_by", 128).nullable()
    val status = varchar("status", 16) // FREE/BUSY/BREAK/ERROR
    val supportedServices = varchar("supported_services", 512).nullable() // csv of codes, null = all

    override val primaryKey = PrimaryKey(id)
}

object ServiceCounters : Table("service_counters") {
    val serviceCode = varchar("service_code", 32)
    val lastSeq = integer("last_seq")

    override val primaryKey = PrimaryKey(serviceCode)
}

object AppCounters : Table("app_counters") {
    val key = varchar("key", 32)
    val value = long("value")

    override val primaryKey = PrimaryKey(key)
}

object Events : LongIdTable("events") {
    val time = long("time") // epoch millis
    val type = varchar("type", 32)
    val text = varchar("text", 512)
    val tone = varchar("tone", 16)
}

object ServiceLogs : LongIdTable("service_logs") {
    val ticketId = varchar("ticket_id", 64)
    val windowId = varchar("window_id", 8)
    val startedAt = long("started_at")
    val completedAt = long("completed_at")
    val durationSec = integer("duration_sec")
    val result = varchar("result", 16)
}
