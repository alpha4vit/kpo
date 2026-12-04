import { useMemo } from 'react'
import { Users, Timer, Check, Activity, Server, Database, Gauge, Radio, Play, RotateCcw, MonitorSmartphone } from 'lucide-react'
import * as api from '../api/client.js'
import { useQueue, useNow } from '../hooks/useQueue.js'
import { queueMetrics, byService, windowTickets, nextTickets, completedToday, waitSeconds as waitSec } from '../store/selectors.js'
import { serviceByCode } from '../data/services.js'
import { KpiCard, SectionTitle, GlassCard, EmptyState } from '../components/ui.jsx'
import { WindowCard, EventFeed, WaitBars, TicketRow } from '../components/queueBits.jsx'
import { formatWait, formatClock } from '../utils/format.js'

const TOPICS = [
  { name: 'queue.tickets', partitions: 6, desc: 'События регистрации и вызова талонов' },
  { name: 'queue.events', partitions: 3, desc: 'Журнал действий операторов и диспетчера' },
  { name: 'queue.metrics', partitions: 2, desc: 'Метрики загрузки окон и времени ожидания' },
]

export default function DispatcherPage() {
  const state = useQueue()
  const now = useNow(2000)

  const metrics = useMemo(() => queueMetrics(state, now), [state, now])
  const serviceItems = useMemo(() => byService(state), [state])
  const next = useMemo(() => nextTickets(state, 6), [state])
  const done = useMemo(() => completedToday(state).sort((a, b) => b.completedAt - a.completedAt).slice(0, 6), [state])

  const windowCards = state.windows.map((w) => {
    const tickets = windowTickets(state, w.id)
    const current = tickets.find((t) => t.status === 'SERVING') ?? tickets.find((t) => t.status === 'CALLED') ?? null
    const doneToday = completedToday(state).filter((t) => t.windowId === w.id && t.servedAt && t.completedAt)
    const avg = doneToday.length
      ? Math.round(doneToday.reduce((a, t) => a + (t.completedAt - t.servedAt) / 60000, 0) / doneToday.length)
      : null
    return { window: w, current, queueLength: metrics.waiting, avgService: avg }
  })

  async function simulate() {
    await api.simulateClient()
  }

  async function reset() {
    await api.resetDemo()
  }

  return (
    <div className="mx-auto max-w-[1400px] px-4 pb-16 pt-6 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight">Панель диспетчера</h1>
          <p className="mt-1 text-[15px] text-[#6E6E73] dark:text-[#98989D]">Мониторинг очередей, окон и брокера сообщений в реальном времени</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary btn-sm" onClick={simulate}>
            <Play size={15} /> Тестовый клиент
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>
            <RotateCcw size={15} /> Сбросить демо
          </button>
        </div>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard icon={Users} label="Ожидают" value={metrics.waiting} sub={`макс. ожидание ${formatWait(metrics.maxWait)}`} tone="info" />
        <KpiCard icon={Timer} label="Среднее ожидание" value={formatWait(metrics.avgWait)} sub="по текущей очереди" tone="busy" />
        <KpiCard icon={Check} label="Обслужено сегодня" value={metrics.servedToday} sub={`среднее обслуживание ${formatClock(metrics.avgService)}`} tone="free" />
        <KpiCard icon={MonitorSmartphone} label="Активные окна" value={`${metrics.activeWindows} / ${state.windows.length}`} sub={`${metrics.freeWindows} свободно`} tone="neutral" />
      </div>

      <div className="mb-6">
        <SectionTitle title="Окна" meta="Текущее состояние и назначенные талоны" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {windowCards.map(({ window, current, queueLength, avgService }) => (
            <WindowCard key={window.id} window={window} currentTicket={current} queueLength={queueLength} avgService={avgService} />
          ))}
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_400px]">
        <div className="flex flex-col gap-5">
          <GlassCard className="p-5">
            <SectionTitle title="Очереди по услугам" meta="Распределение ожидающих талонов" />
            <WaitBars items={serviceItems} now={now} />
          </GlassCard>

          <GlassCard className="p-5">
            <SectionTitle title="Ближайшие талоны" meta="Следующие в общей очереди" />
            {next.length ? (
              <div className="flex flex-col gap-2">{next.map((t) => <TicketRow key={t.id} ticket={t} now={now} showWindow />)}</div>
            ) : (
              <EmptyState icon={Check} title="Очередь пуста" text="Все талоны обработаны" />
            )}
          </GlassCard>

          <GlassCard className="p-5">
            <SectionTitle title="Последние завершённые" meta="Сегодня" />
            {done.length ? (
              <div className="flex flex-col gap-2">{done.map((t) => <TicketRow key={t.id} ticket={t} now={now} compact showWindow />)}</div>
            ) : (
              <EmptyState icon={Check} title="Нет завершённых" text="Завершённые талоны появятся после обслуживания" />
            )}
          </GlassCard>
        </div>

        <div className="flex flex-col gap-5">
          <GlassCard className="p-5">
            <SectionTitle title="Kafka · брокер" meta="Темы, партиции и consumer lag" />
            <div className="mb-4 flex items-center gap-2">
              <span className="dot dot-free dot-pulse" />
              <p className="text-[13px] font-semibold">Брокер онлайн</p>
              <PillSmall tone="free">lag {metrics.waiting}</PillSmall>
            </div>
            <div className="flex flex-col gap-2">
              {TOPICS.map((t) => (
                <div key={t.name} className="glass-inset px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="tabular text-[13px] font-semibold">{t.name}</p>
                    <span className="text-[11px] text-[#8E8E93] dark:text-[#8E8E93]">{t.partitions} партиций</span>
                  </div>
                  <p className="mt-0.5 text-[12px] text-[#6E6E73] dark:text-[#98989D]">{t.desc}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="glass-inset rounded-2xl p-2.5"><p className="kpi-num-sm">{state.windows.length}</p><p className="text-[11px] text-[#8E8E93] dark:text-[#8E8E93]">окон</p></div>
              <div className="glass-inset rounded-2xl p-2.5"><p className="kpi-num-sm">{metrics.waiting}</p><p className="text-[11px] text-[#8E8E93] dark:text-[#8E8E93]">ожидают</p></div>
              <div className="glass-inset rounded-2xl p-2.5"><p className="kpi-num-sm">{formatClock(metrics.avgService)}</p><p className="text-[11px] text-[#8E8E93] dark:text-[#8E8E93]">ср. обслуж.</p></div>
            </div>
          </GlassCard>

          <GlassCard className="p-5">
            <SectionTitle title="Активность" meta="Последние события системы" />
            <EventFeed events={state.events.slice(0, 12)} />
          </GlassCard>
        </div>
      </div>
    </div>
  )
}

function PillSmall({ children, tone = 'neutral' }) {
  return <span className={`pill tone-${tone}`}>{children}</span>
}
