package com.kpo.queue.domain

/**
 * Service categories map 1:1 to Kafka topics (`queue.tickets.<CODE>`)
 * and to the letter prefix of ticket numbers, mirroring the frontend
 * `src/data/services.js` contract.
 */
enum class ServiceCategory(
    val code: String,
    val letter: String,
    val title: String,
    val short: String,
    val description: String,
    val avgMinutes: Int,
    val icon: String,
) {
    DEPOSITS("DEPOSITS", "A", "Вклады и металлические счета", "Вклады",
        "Открытие и ведение вкладов, металлические счета", 8, "PiggyBank"),
    CREDITS("CREDITS", "B", "Кредиты", "Кредиты",
        "Потребительские, автокредиты, кредитные линии", 12, "HandCoins"),
    CARDS("CARDS", "C", "Банковские и кредитные карты", "Карты",
        "Выпуск и обслуживание карт, перевыпуск", 10, "CreditCard"),
    MORTGAGE("MORTGAGE", "D", "Ипотека", "Ипотека",
        "Ипотечное кредитование, консультации", 20, "Home"),
    SAFE_BOXES("SAFE_BOXES", "E", "Индивидуальные сейфы", "Сейфы",
        "Аренда сейфовых ячеек, доступ", 15, "Lock"),
    PAYMENTS("PAYMENTS", "F", "Платежи", "Платежи",
        "Коммунальные, налоговые, произвольные платежи", 7, "QrCode"),
    CASH("CASH", "G", "Приём и выдача наличных / пенсия", "Наличные",
        "Кассовые операции, выдача пенсий", 9, "Banknote"),
    TRANSFERS("TRANSFERS", "H", "Денежные переводы", "Переводы",
        "Переводы внутри банка и наружу", 8, "ArrowLeftRight"),
    EXCHANGE("EXCHANGE", "I", "Валютно-обменные операции", "Обмен валюты",
        "Покупка и продажа валюты", 6, "RefreshCcw");

    val topic: String get() = "queue.tickets.$code"

    companion object {
        fun fromCode(code: String): ServiceCategory? = entries.firstOrNull { it.code == code }
        fun fromTopic(topic: String): ServiceCategory? =
            entries.firstOrNull { it.topic == topic }
    }
}

enum class TicketStatus {
    WAITING, CALLED, IN_SERVICE, COMPLETED, CANCELLED;

    /** Status code used by the frontend store. */
    val frontendCode: String
        get() = when (this) {
            WAITING -> "REGISTERED"
            CALLED -> "CALLED"
            IN_SERVICE -> "SERVING"
            COMPLETED -> "COMPLETED"
            CANCELLED -> "CANCELLED"
        }

    companion object {
        fun fromFrontend(code: String): TicketStatus? = when (code) {
            "REGISTERED" -> WAITING
            "CALLED" -> CALLED
            "SERVING" -> IN_SERVICE
            "COMPLETED" -> COMPLETED
            "CANCELLED" -> CANCELLED
            else -> null
        }
    }
}

enum class WindowStatus {
    FREE, BUSY, ON_BREAK, ERROR;

    /** Status code used by the frontend store. */
    val frontendCode: String
        get() = when (this) {
            FREE -> "FREE"
            BUSY -> "BUSY"
            ON_BREAK -> "BREAK"
            ERROR -> "ERROR"
        }

    companion object {
        fun fromFrontend(code: String): WindowStatus? = when (code) {
            "FREE" -> FREE
            "BUSY" -> BUSY
            "BREAK" -> ON_BREAK
            "ERROR" -> ERROR
            else -> null
        }
    }
}
