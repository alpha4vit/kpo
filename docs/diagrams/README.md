# IDEF0 Diagrams

This folder contains the IDEF0 Context Diagram (Level A-0) for the Electronic Queue Management System.

## Files

| File | Description |
|------|-------------|
| `idef0_context.puml` | PlantUML source (recommended for editing) |
| `idef0_context.dot` | GraphViz DOT source (strict orthogonal `splines=ortho`) |
| `idef0_context.png` | High-resolution PNG render (1920×1080+) |
| `idef0_context.svg` | Scalable vector render (ideal for docs) |

## Rendering

### PlantUML (recommended)
```bash
# Requires: plantuml + graphviz (dot)
plantuml -tpng -dpi 300 idef0_context.puml
plantuml -tsvg idef0_context.puml
```

### GraphViz DOT
```bash
# Requires: graphviz
dot -Tpng -Gdpi=300 idef0_context.dot -o idef0_context.png
dot -Tsvg idef0_context.dot -o idef0_context.svg
```

## Diagram Specification (A-0)

- **Central Activity (A0)**: Управление очередью клиентов в учреждении
- **Inputs (← Left)**: Посетители, Данные предварительной записи
- **Controls (↓ Top)**: Регламент и расписание, Приоритеты и маршрутизация, Конфигурация окон и услуг
- **Mechanisms (↑ Bottom)**: Программная система (Ktor/Kafka/PostgreSQL/Web UI), Операторы окон, Терминал и табло
- **Outputs (→ Right)**: Обслуженные клиенты, Электронные талоны и уведомления, Журнал событий и статистика

All labels in Russian per IDEF0 standard. Arrows use orthogonal (90°) routing.
