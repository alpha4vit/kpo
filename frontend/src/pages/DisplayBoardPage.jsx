import { useMemo } from 'react'
import { Ticket, MonitorSmartphone, Users, Clock } from 'lucide-react'
import * as api from '../api/client.js'
import { useQueue, useNow } from '../hooks/useQueue.js'
import { serviceByCode } from '../data/services.js'
import { TicketStatusPill, GlassCard, EmptyState, SectionTitle } from '../components/ui.jsx'
import { formatWait, formatTime } from '../utils/format.js'
import { waitSeconds as waitSec } from '../store/selectors.js'

export default function DisplayBoardPage() {
  const state = useQueue()
  const now = useNow(1000)

  // Get all called and serving tickets (active calls)
  const activeCalls = useMemo(() => {
    return state.tickets
      .filter((t) => t.status === 'CALLED' || t.status === 'SERVING')
      .sort((a, b) => {
        // Sort by calledAt, then by createdAt
        const timeA = a.calledAt ?? a.createdAt
        const timeB = b.calledAt ?? b.createdAt
        return timeA - timeB
      })
  }, [state.tickets])

  // Get recently completed tickets (last 5) for history
  const recentCompleted = useMemo(() => {
    return state.tickets
      .filter((t) => t.status === 'COMPLETED')
      .sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0))
      .slice(0, 5)
  }, [state.tickets])

  const waitingCount = state.tickets.filter((t) => t.status === 'REGISTERED').length
  const activeWindows = state.windows.filter((w) => w.status === 'BUSY').length

  return (
    <div className="mx-auto max-w-[1400px] px-4 pb-16 pt-6 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight">Электронное табло</h1>
          <p className="mt-1 text-[15px] text-[#6E6E73] dark:text-[#98989D]">Вызовы клиентов на окна обслуживания в реальном времени</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="glass-soft flex items-center gap-2 px-4 py-2 rounded-2xl">
            <MonitorSmartphone size={16} className="t-brand" />
            <span className="text-[13px] font-medium">Онлайн</span>
          </div>
        </div>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlassCard className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-[#6E6E73] dark:text-[#98989D]">Ожидают в очереди</p>
              <p className="kpi-num mt-1">{waitingCount}</p>
            </div>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#3B8ED0]/12 text-[#3B8ED0] dark:bg-[#3B8ED0]/20 dark:text-[#5EB3F6]">
              <Users size={20} strokeWidth={2} />
            </span>
          </div>
        </GlassCard>
        <GlassCard className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-[#6E6E73] dark:text-[#98989D]">Активных вызовов</p>
              <p className="kpi-num mt-1">{activeCalls.length}</p>
            </div>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#FF9F0A]/12 text-[#FF9F0A] dark:bg-[#FF9F0A]/20 dark:text-[#FFB340]">
              <Ticket size={20} strokeWidth={2} />
            </span>
          </div>
        </GlassCard>
        <GlassCard className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-[#6E6E73] dark:text-[#98989D]">Работающих окон</p>
              <p className="kpi-num mt-1">{activeWindows} / {state.windows.length}</p>
            </div>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#34C759]/12 text-[#34C759] dark:bg-[#34C759]/20 dark:text-[#34D399]">
              <MonitorSmartphone size={20} strokeWidth={2} />
            </span>
          </div>
        </GlassCard>
        <GlassCard className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-[#6E6E73] dark:text-[#98989D]">Макс. ожидание</p>
              <p className="kpi-num mt-1">
                {activeCalls.length > 0
                  ? formatWait(Math.max(...activeCalls.map((t) => waitSec(t, now))))
                  : '—'}
              </p>
            </div>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#8E8E93]/12 text-[#8E8E93] dark:bg-[#8E8E93]/20 dark:text-[#8E8E93]">
              <Clock size={20} strokeWidth={2} />
            </span>
          </div>
        </GlassCard>
      </div>

      <div className="grid gap-5 xl:grid-cols-[2fr_1fr]">
        <div className="flex flex-col gap-5">
          <GlassCard className="p-5">
            <SectionTitle title="Текущие вызовы" meta={`${activeCalls.length} клиент${activeCalls.length === 1 ? '' : activeCalls.length < 5 ? 'а' : 'ов'} ожида${activeCalls.length === 1 ? 'т' : 'ют'} у окон`} />
            {activeCalls.length > 0 ? (
              <div className="flex flex-col gap-3">
                {activeCalls.map((ticket, index) => (
                  <DisplayBoardTicketRow
                    key={ticket.id}
                    ticket={ticket}
                    now={now}
                    index={index + 1}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Ticket}
                title="Нет активных вызовов"
                text="Когда оператор вызовет следующего клиента, талон появится здесь"
              />
            )}
          </GlassCard>

          <GlassCard className="p-5">
            <SectionTitle title="История последних завершённых" meta="Последние 5 обслуженных талонов" />
            {recentCompleted.length > 0 ? (
              <div className="flex flex-col gap-2">
                {recentCompleted.map((ticket) => (
                  <DisplayBoardHistoryRow key={ticket.id} ticket={ticket} now={now} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Ticket}
                title="Нет завершённых талонов"
                text="История появится после обслуживания первых клиентов"
              />
            )}
          </GlassCard>
        </div>

        <div className="flex flex-col gap-5">
          <GlassCard className="p-5">
            <SectionTitle title="Статус окон" meta="Текущая загрузка" />
            <div className="flex flex-col gap-2">
              {state.windows.map((window) => (
                <DisplayBoardWindowRow key={window.id} window={window} state={state} now={now} />
              ))}
            </div>
          </GlassCard>

          <GlassCard className="p-5">
            <SectionTitle title="Очереди по услугам" meta="Количество ожидающих" />
            <div className="flex flex-col gap-2">
              {Object.entries(state.counters).map(([code, seq]) => {
                const svc = serviceByCode[code]
                if (!svc) return null
                const count = state.tickets.filter((t) => t.serviceCode === code && t.status === 'REGISTERED').length
                if (count === 0) return null
                return (
                  <div key={code} className="glass-inset flex items-center justify-between gap-3 px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#3B8ED0]/10 text-[#3B8ED0] dark:bg-[#3B8ED0]/18 dark:text-[#5EB3F6]">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                        </svg>
                      </span>
                      <span className="text-[13px] font-medium">{svc.short}</span>
                    </div>
                    <span className="pill tone-info">{count}</span>
                  </div>
                )
              })}
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  )
}

function DisplayBoardTicketRow({ ticket, now, index }) {
  const svc = serviceByCode[ticket.serviceCode]
  const wait = waitSec(ticket, now)
  const isServing = ticket.status === 'SERVING'

  return (
    <div className={`glass-strong lift flex items-center gap-4 p-4 ${isServing ? 'ring-2 ring-[#34C759]/30 dark:ring-[#34D399]/30' : ''}`}>
      <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#3B8ED0]/12 text-[#2574B8] dark:bg-[#3B8ED0]/20 dark:text-[#5EB3F6]">
        <span className="text-[24px] font-extrabold tabular">{index}</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-3 flex-wrap">
          <span className="ticket-number text-[36px] font-extrabold tracking-tight tabular">{ticket.ticketNumber}</span>
          <div className="flex flex-col gap-2 items-start">
            <TicketStatusPill status={ticket.status} />
            {svc && (
              <span className="pill tone-info">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                {svc.short}
              </span>
            )}
          </div>
        </div>
        <p className="mt-1 truncate text-[14px] text-[#6E6E73] dark:text-[#98989D]">
          {ticket.clientName} · Ожидание: <span className="tabular font-semibold t-ink">{formatWait(wait)}</span>
          {ticket.calledAt && ` · Вызван: ${formatTime(ticket.calledAt)}`}
        </p>
      </div>
      <div className="shrink-0 text-center">
        <p className="text-[11px] text-[#8E8E93] dark:text-[#8E8E93]">ОКНО</p>
        <p className="text-4xl font-extrabold tracking-tight tabular t-brand-ink">{ticket.windowId ?? '—'}</p>
      </div>
    </div>
  )
}

function DisplayBoardHistoryRow({ ticket, now }) {
  const svc = serviceByCode[ticket.serviceCode]
  const duration = ticket.servedAt && ticket.completedAt
    ? Math.round((ticket.completedAt - ticket.servedAt) / 60000)
    : null

  return (
    <div className="glass-inset flex items-center gap-3 px-3 py-2.5">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#34C759]/12 text-[#1E7E34] dark:bg-[#34C759]/20 dark:text-[#34D399]">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="tabular text-[14px] font-bold">{ticket.ticketNumber}</span>
          {svc && <span className="pill tone-free">{svc.short}</span>}
        </div>
        <p className="truncate text-[12px] text-[#6E6E73] dark:text-[#98989D]">
          {ticket.clientName} · Окно: {ticket.windowId ?? '—'}
          {duration != null && ` · Обслуживание: ${duration} мин`}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="tabular text-[12px] font-semibold">{formatTime(ticket.completedAt)}</p>
      </div>
    </div>
  )
}

function DisplayBoardWindowRow({ window, state, now }) {
  const tickets = state.tickets.filter((t) => t.windowId === window.id && (t.status === 'CALLED' || t.status === 'SERVING'))
  const current = tickets.find((t) => t.status === 'SERVING') ?? tickets.find((t) => t.status === 'CALLED') ?? null

  return (
    <div className="glass-inset flex items-center justify-between gap-3 px-3 py-2.5">
      <div className="flex items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#3B8ED0]/12 text-[14px] font-bold text-[#2574B8] dark:bg-[#3B8ED0]/20 dark:text-[#5EB3F6]">
          {window.number}
        </span>
        <div>
          <p className="text-[13px] font-semibold">{window.name}</p>
          <p className="text-[11px] text-[#8E8E93] dark:text-[#8E8E93]">{window.operator ?? 'Не назначен'}</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span className={`pill tone-${window.status === 'FREE' ? 'free' : window.status === 'BUSY' ? 'busy' : window.status === 'BREAK' ? 'break' : 'error'}`}>
          {window.status === 'FREE' && 'Свободно'}
          {window.status === 'BUSY' && 'Занято'}
          {window.status === 'BREAK' && 'Перерыв'}
          {window.status === 'ERROR' && 'Ошибка'}
        </span>
        {current && (
          <span className="tabular text-[13px] font-bold t-brand-ink">{current.ticketNumber}</span>
        )}
      </div>
    </div>
  )
}
