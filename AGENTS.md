# KPO — Electronic Queue Management System

Bank queue system: React frontend + Kotlin/Ktor backend + PostgreSQL + Kafka.

## Layout

- `frontend/` — React 18 + Vite + Tailwind 4. Talks to the backend via `/api/*`
  (Vite proxy → `localhost:8080`) and `/ws/queue` WebSocket.
- `backend/` — Kotlin + Ktor (Netty), Exposed ORM, HikariCP, Flyway, kafka-clients.
  Domain: `Client`, `ServiceWindow`, `QueueDispatcher` under
  `backend/src/main/kotlin/com/kpo/queue/`.
- `docker-compose.yml` — PostgreSQL 16 (`localhost:5434`) and Apache Kafka in
  KRaft mode, no Zookeeper (`localhost:9092`).

## Run

```bash
docker compose up -d          # postgres + kafka
cd backend && gradle run      # API on :8080
cd frontend && npm run dev    # UI on :5173
```

Environment overrides: `DB_URL`, `DB_USER`, `DB_PASSWORD`, `KAFKA_BOOTSTRAP`, `PORT`.

## Contract notes

- The frontend store snapshot shape (`windows`, `tickets`, `events`, `counters`,
  `ticketSeq`, `eventSeq`) is produced by `GET /api/state` and pushed over
  `/ws/queue` after every mutation. Epoch times are millis.
- Ticket statuses: `REGISTERED/CALLED/SERVING/COMPLETED/CANCELLED`.
  Window statuses: `FREE/BUSY/BREAK/ERROR`.
- Kafka topics: `queue.tickets.<SERVICE_CODE>` per category + `queue.events`.
  Consumer group `queue-dispatcher` commits offsets after each poll.
- DB schema: `backend/src/main/resources/db/migration/V1__init.sql`.

ВАЖНОЕ ПРАВИЛО ВЫВОДА:
После написания ответа на задачу по курсовой работе не просто выводи текст в чат, а:
1. Сохрани чистый текст раздела (без лишних комментариев от себя) во временный файл `temp_section.md` в корне проекта.
2. Запусти в терминале команду `python3 ~/md2gost.py temp_section.md <имя_раздела>.docx` (например, `user_guide.docx`), чтобы сразу сгенерировать готовый Word-документ по ГОСТу, и удали `temp_section.md`.
