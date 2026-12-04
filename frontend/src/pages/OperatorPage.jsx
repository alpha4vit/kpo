import { useMemo, useState } from 'react'
import { ArrowLeft, Check, History, ListOrdered, MonitorSmartphone, Pause, Play, RotateCcw, SkipForward, Users, X } from 'lucide-react'
import * as api from '../api/client.js'
import { useQueue, useNow } from '../hooks/useQueue.js'
import { windowTickets, nextTickets, completedToday, waitSeconds as waitSec } from '../store/selectors.js'
import { serviceByCode } from '../data/services.js'
import { WindowStatusPill, TicketStatusPill, EmptyState, GlassCard, SectionTitle, Pill } from '../components/ui.jsx'
import { TicketRow } from '../components/queueBits.jsx'
import { formatClock, formatTime, formatWait, formatDateTime } from '../utils/format.js'

const OPERATOR_NAME = 'Вы'

export default function OperatorPage() {
  const state = useQueue()
  const [windowId, setWindowId] = useState(null)
  const [busy, setBusy] = useState(null)
  const [claimError, setClaimError] = useState('')

  const claimed = state.windows.find((w) => w.id === windowId && w.occupiedBy === OPERATOR_NAME) ?? null

  async function claim(w) {
    if (busy) return
    setBusy(w.id)
    setClaimError('')
    try {
      const res = await api.claimWindow(w.id, OPERATOR_NAME)
      if (res) setWindowId(w.id)
      else setClaimError(`Окно ${w.number} уже занято`)
    } finally {
      setBusy(null)
    }
  }

  if (claimed) {
    return <OperatorWorkspace windowId={claimed.id} onExit={() => setWindowId(null)} />
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-16 pt-6 sm:px-6">
      <div className="mb-6">
        <h1 className="text-[28px] font-bold tracking-tight">Выбор окна</h1>
        <p className="mt-1 text-[15px] text-[#6E6E73] dark:text-[#98989D]">Занятые окна недоступны. Свободное окно можно занять для смены</p>
      </div>

      {claimError && <p className="mb-4 text-[13px] font-medium text-[#FF453A]">{claimError}</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {state.windows.map((w) => {
          const tickets = windowTickets(state, w.id)
          const current = tickets.find((t) => t.status === 'SERVING') ?? tickets.find((t) => t.status === 'CALLED') ?? null
          const mine = w.occupiedBy === OPERATOR_NAME
          const claimable = w.status === 'FREE' && !w.occupiedBy
          const occupant = w.operator ?? 'Свободно'

          let action = { label: 'Занято', className: 'btn-ghost', onClick: null, disabled: true }
          if (mine) action = { label: 'Открыть', className: 'btn-secondary', onClick: () => setWindowId(w.id), disabled: false }
          else if (claimable) action = { label: busy === w.id ? 'Занятие…' : 'Занять окно', className: 'btn-primary', onClick: () => claim(w), disabled: Boolean(busy) }
          else if (w.status === 'BREAK') action = { label: 'Перерыв', className: 'btn-ghost', onClick: null, disabled: true }
          else if (w.status === 'ERROR') action = { label: 'Ошибка', className: 'btn-ghost', onClick: null, disabled: true }

          return (
            <GlassCard key={w.id} className="glass-strong lift flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#3B8ED0]/12 text-[20px] font-bold text-[#2574B8] dark:bg-[#3B8ED0]/20 dark:text-[#5EB3F6]">
                    {w.number}
                  </span>
                  <div>
                    <p className="text-[16px] font-bold tracking-tight">{w.name}</p>
                    <p className="flex items-center gap-1.5 text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                      <Users size={13} strokeWidth={2.1} /> Оператор: {occupant}
                    </p>
                  </div>
                </div>
                <WindowStatusPill status={w.status} />
              </div>

              <div className="glass-inset mt-4 rounded-2xl px-3 py-2.5 text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                {current ? (
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate">{current.ticketNumber} · {serviceByCode[current.serviceCode]?.short}</span>
                    <span className="shrink-0">{current.clientName}</span>
                  </span>
                ) : (
                  'Нет активного талона'
                )}
              </div>

              <button
                type="button"
                className={`btn ${action.className} mt-4 w-full`}
                disabled={action.disabled || (busy != null && !mine)}
                onClick={action.onClick ?? undefined}
              >
                {action.label}
              </button>
            </GlassCard>
          )
        })}
      </div>
    </div>
  )
}

function CompactTimeline({ ticket, className = '' }) {
  const steps = [
    { key: 'created', label: 'Рег', time: ticket.createdAt },
    { key: 'called', label: 'Вызван', time: ticket.calledAt },
    { key: 'served', label: 'Обслуж.', time: ticket.servedAt },
    { key: 'done', label: ticket.status === 'CANCELLED' ? 'Отмена' : 'Заверш.', time: ticket.completedAt },
  ]
  const order = { REGISTERED: 0, CALLED: 1, SERVING: 2, COMPLETED: 3, CANCELLED: 3 }
  const current = order[ticket.status] ?? 0
  const finished = ticket.status === 'COMPLETED' || ticket.status === 'CANCELLED'

  return (
    <div className={`glass-inset grid grid-cols-4 gap-1 px-2 py-1.5 ${className}`}>
      {steps.map((s, i) => {
        const done = i < current || (i === current && finished)
        const active = i === current && !finished
        return (
          <div key={s.key} className="flex min-w-0 items-center justify-center gap-1">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${done ? 'bg-[#34C759]' : active ? 'bg-[#3B8ED0] dot-pulse' : 'bg-black/15 dark:bg-white/20'}`} />
            <p className={`truncate text-[9px] font-semibold leading-none ${active ? 't-brand-ink' : done ? 't-ink' : 't-label-2'}`}>{s.label}</p>
            <p className="shrink-0 text-[9px] leading-none text-[#8E8E93] dark:text-[#8E8E93]">{s.time ? formatTime(s.time) : '—'}</p>
          </div>
        )
      })}
    </div>
  )
}

function OperatorWorkspace({ windowId, onExit }) {
  const state = useQueue()
  const now = useNow(1000)
  const [busy, setBusy] = useState(null)

  const window = state.windows.find((w) => w.id === windowId) ?? null
  const winTickets = useMemo(() => (window ? windowTickets(state, window.id) : []), [state, window])
  const serving = winTickets.find((t) => t.status === 'SERVING') ?? null
  const called = winTickets.find((t) => t.status === 'CALLED') ?? null
  const active = serving ?? called
  const next = useMemo(() => nextTickets(state, 8), [state])
  const completed = useMemo(
    () => (window ? completedToday(state).filter((t) => t.windowId === window.id).sort((a, b) => b.completedAt - a.completedAt).slice(0, 5) : []),
    [state, window],
  )
  const servedToday = useMemo(() => (window ? completedToday(state).filter((t) => t.windowId === window.id).length : 0), [state, window])
  const avgServiceMin = useMemo(() => {
    if (!window) return null
    const done = completedToday(state).filter((t) => t.windowId === window.id && t.servedAt && t.completedAt)
    if (!done.length) return null
    return Math.round(done.reduce((a, t) => a + (t.completedAt - t.servedAt) / 60000, 0) / done.length)
  }, [state, window])
  const waitingCount = state.tickets.filter((t) => t.status === 'REGISTERED').length

  if (!window) return null

  const activeWait = active ? waitSec(active, now) : 0
  const serviceElapsed = serving?.servedAt ? Math.max(0, Math.floor((now - serving.servedAt) / 1000)) : 0
  const onBreak = window.status === 'BREAK'
  const onError = window.status === 'ERROR'

  async function run(key, fn) {
    if (busy) return
    setBusy(key)
    try { await fn() } finally { setBusy(null) }
  }

  const callNext = () => run('call', () => api.callNext(window.id))
  const start = () => run('start', () => api.startService(window.id))
  const skip = () => run('skip', () => api.skipClient(window.id))
  const complete = (result = 'SUCCESS') => run(`done-${result}`, () => api.completeService(window.id, result))
  const toggleBreak = () => run('break', () => api.setWindowStatus(window.id, onBreak || onError ? 'FREE' : 'BREAK'))
  const release = () => run('release', async () => {
    const res = await api.releaseWindow(window.id)
    if (res) onExit?.()
  })

  return (
    <div className="mx-auto flex max-w-[1400px] flex-col px-4 pb-16 pt-3 sm:px-6 xl:h-[calc(100vh-72px)] xl:overflow-hidden xl:pb-2">
      <div className="mb-2 flex shrink-0 flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight">Рабочее место оператора</h1>
          <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D]">Обслуживание клиентов и управление окном</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy != null || Boolean(active)} onClick={release} title={active ? 'Сначала завершите или верните активного клиента' : 'Вернуться к выбору окна'}>
            <ArrowLeft size={15} strokeWidth={2.1} /> Сменить окно
          </button>
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy != null} onClick={() => run('reset', () => api.resetDemo())}>
            <RotateCcw size={15} strokeWidth={2.1} /> Сбросить демо
          </button>
        </div>
      </div>

      <GlassCard className="glass-strong mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2 p-3">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-[#3B8ED0]/12 text-[16px] font-bold text-[#2574B8] dark:bg-[#3B8ED0]/20 dark:text-[#5EB3F6]">
            {window.number}
          </span>
          <div>
            <p className="text-[16px] font-bold tracking-tight">{window.name}</p>
            <p className="text-[11px] text-[#6E6E73] dark:text-[#98989D]">{window.operator ?? 'Не назначен'}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <WindowStatusPill status={window.status} />
          <Pill tone="info">Сегодня обслужено: {servedToday}</Pill>
          <Pill tone="neutral">Среднее время: {avgServiceMin != null ? `${avgServiceMin} мин` : '—'}</Pill>
          <Pill tone={waitingCount > 10 ? 'busy' : 'free'}>В очереди: {waitingCount}</Pill>
        </div>
      </GlassCard>

      <div className="grid min-h-0 flex-1 gap-3 grid-cols-1 xl:grid-cols-[minmax(0,340px)_minmax(0,1fr)_minmax(0,340px)] xl:grid-rows-[minmax(0,1fr)]">
        <GlassCard className="glass-strong flex h-full min-h-[300px] flex-col p-3 xl:min-h-0">
          <SectionTitle title="Очередь" meta={`${next.length} ожидают · ${winTickets.length} назначено окну`} />
          <div className="flex flex-col gap-2 xl:min-h-0 xl:flex-1 xl:overflow-y-auto xl:pr-1">
            {winTickets.length === 0 && next.length === 0 && (
              <EmptyState compact icon={ListOrdered} title="Очередь пуста" text="Новые талоны появятся после регистрации клиентов" />
            )}
            {winTickets.map((t) => <TicketRow key={t.id} ticket={t} now={now} showWindow compact />)}
            {next.map((t) => <TicketRow key={t.id} ticket={t} now={now} compact />)}
          </div>
        </GlassCard>

        <div className="order-first flex min-h-0 flex-col gap-3 xl:order-none xl:h-full">
          <GlassCard className="glass-strong flex min-h-[300px] flex-col p-3 xl:min-h-0 xl:flex-1">
            <div className="mb-2 flex items-end justify-between gap-2">
              <h2 className="text-[16px] font-bold tracking-tight">Текущий клиент</h2>
              <p className="text-[11px] text-[#6E6E73] dark:text-[#98989D]">{window.status === 'BREAK' ? 'Перерыв' : window.status === 'ERROR' ? 'Ошибка окна' : active ? serviceByCode[active.serviceCode]?.short : 'Окно свободно'}</p>
            </div>

            {onBreak || onError ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
                <EmptyState compact icon={onBreak ? Pause : X} title={onBreak ? 'Перерыв' : 'Ошибка окна'} text={onBreak ? 'Окно временно недоступно' : 'Требуется вмешательство диспетчера'} />
                <button type="button" className="btn btn-primary w-full" disabled={busy} onClick={toggleBreak}>
                  <Play size={16} /> Вернуть в работу
                </button>
              </div>
            ) : active ? (
              <div className="flex flex-1 flex-col">
                <div className="glass-inset flex items-center gap-3 p-3">
                  <p className="tabular shrink-0 text-[30px] font-extrabold leading-none tracking-tight">{active.ticketNumber}</p>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold">{serviceByCode[active.serviceCode]?.title}</p>
                    <p className="truncate text-[11px] text-[#6E6E73] dark:text-[#98989D]">{active.clientName}</p>
                  </div>
                  <TicketStatusPill status={active.status} />
                </div>

                <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                  <div className="glass-inset rounded-lg p-1.5">
                    <p className="text-[9px] text-[#8E8E93] dark:text-[#8E8E93]">Ожидание</p>
                    <p className="tabular mt-0.5 text-[15px] font-bold">{formatWait(activeWait)}</p>
                  </div>
                  <div className="glass-inset rounded-lg p-1.5">
                    <p className="text-[9px] text-[#8E8E93] dark:text-[#8E8E93]">Регистрация</p>
                    <p className="tabular mt-0.5 text-[15px] font-bold">{formatDateTime(active.createdAt)}</p>
                  </div>
                  <div className="glass-inset rounded-lg p-1.5">
                    <p className="text-[9px] text-[#8E8E93] dark:text-[#8E8E93]">Обслуживание</p>
                    <p className="tabular mt-0.5 text-[15px] font-bold">{serving ? formatClock(serviceElapsed) : '—'}</p>
                  </div>
                </div>

                <CompactTimeline ticket={active} className="mt-2" />

                <div className="mt-auto flex flex-col gap-2 pt-2">
                  {active.status === 'CALLED' && (
                    <>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <button type="button" className="btn btn-primary w-full sm:flex-1" disabled={busy} onClick={start}>
                          <Play size={16} /> Клиент подошёл
                        </button>
                        <button type="button" className="btn btn-secondary w-full sm:w-auto" disabled={busy || Boolean(serving)} onClick={toggleBreak}>
                          <Pause size={16} /> Перерыв
                        </button>
                      </div>
                      <button type="button" className="btn btn-secondary w-full" disabled={busy} onClick={skip}>
                        <SkipForward size={16} /> Не подошёл
                      </button>
                    </>
                  )}
                  {active.status === 'SERVING' && (
                    <>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <button type="button" className="btn btn-primary w-full sm:flex-1" disabled={busy} onClick={() => complete('SUCCESS')}>
                          <Check size={16} /> Завершить обслуживание
                        </button>
                        <button type="button" className="btn btn-secondary w-full sm:w-auto" disabled={busy || Boolean(serving)} onClick={toggleBreak}>
                          <Pause size={16} /> Перерыв
                        </button>
                      </div>
                      <button type="button" className="btn btn-secondary w-full" disabled={busy} onClick={() => complete('ERROR')}>
                        <X size={16} /> Завершить с ошибкой
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col">
                <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
                  <EmptyState compact icon={MonitorSmartphone} title="Нет активного клиента" text={next.length ? `В очереди ${next.length} талонов` : 'Очередь пуста'} />
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button type="button" className="btn btn-primary w-full sm:flex-1" disabled={busy || !next.length} onClick={callNext}>
                    <Play size={16} /> {busy === 'call' ? 'Вызов…' : 'Вызвать следующего'}
                  </button>
                  <button type="button" className="btn btn-secondary w-full sm:w-auto" disabled={busy} onClick={toggleBreak}>
                    <Pause size={16} /> Перерыв
                  </button>
                </div>
              </div>
            )}
          </GlassCard>
        </div>

        <GlassCard className="glass-strong flex h-full min-h-[300px] flex-col p-3 xl:min-h-0">
          <SectionTitle title="Последние завершённые" meta="Сегодня" />
          <div className="flex flex-col gap-2 xl:min-h-0 xl:flex-1 xl:overflow-y-auto xl:pr-1">
            {completed.length ? (
              completed.map((t) => <TicketRow key={t.id} ticket={t} now={now} compact showWindow />)
            ) : (
              <EmptyState compact icon={History} title="Нет завершённых" text="Завершённые талоны появятся здесь" />
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  )
}
