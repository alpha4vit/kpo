package com.kpo.queue.db

import com.zaxxer.hikari.HikariConfig
import com.zaxxer.hikari.HikariDataSource
import org.flywaydb.core.Flyway

object Database {

    private val jdbcUrl = System.getenv("DB_URL")
        ?: "jdbc:postgresql://localhost:5434/kpo_queue"
    private val dbUser = System.getenv("DB_USER") ?: "kpo"
    private val dbPassword = System.getenv("DB_PASSWORD") ?: "kpo"

    fun init() {
        Flyway.configure()
            .dataSource(jdbcUrl, dbUser, dbPassword)
            .locations("classpath:db/migration")
            .load()
            .migrate()

        val hikari = HikariDataSource(
            HikariConfig().apply {
                this.jdbcUrl = Database.jdbcUrl
                this.username = dbUser
                this.password = dbPassword
                maximumPoolSize = 10
                isAutoCommit = false
                transactionIsolation = "TRANSACTION_READ_COMMITTED"
            }
        )
        org.jetbrains.exposed.sql.Database.connect(hikari)
    }
}
