import { useMemo, useState } from 'react'
import { Ticket, Info, Users, ListOrdered, Clock, RotateCcw, X } from 'lucide-react'
import * as api from '../api/client.js'
import { useQueue, useNow } from '../hooks/useQueue.js'
import { serviceQueue, waitSeconds as waitSec } from '../store/selectors.js'
import { serviceByCode, SERVICES } from '../data/services.js'
import ServiceIcon from '../components/ServiceIcon.jsx'
import { Timeline, TicketRow } from '../components/queueBits.jsx'
import { TicketStatusPill, EmptyState, GlassCard } from '../components/ui.jsx'
import { formatDateTime, formatWait } from '../utils/format.js'

export default function ClientPage() {
  const state = useQueue()
  const now = useNow(1000)
  const [selected, setSelected] = useState(null)
  const [issuedId, setIssuedId] = useState(null)
  const [busy, setBusy] = useState(false)

  const ticket = useMemo(() => state.tickets.find((t) => t.id === issuedId) ?? null, [state.tickets, issuedId])
  const service = serviceByCode[selected]
  const position = useMemo(() => {
    if (!ticket || ticket.status !== 'REGISTERED') return null
    const q = serviceQueue(state, ticket.serviceCode)
    const idx = q.findIndex((t) => t.id === ticket.id)
    return idx >= 0 ? idx + 1 : null
  }, [ticket, state])

  const activeNow = state.tickets.filter((t) => t.status === 'CALLED' || t.status === 'SERVING')
  const waitingCount = state.tickets.filter((t) => t.status === 'REGISTERED').length

  async function issue() {
    if (!selected || busy) return
    setBusy(true)
    try {
      const t = await api.createClient({ serviceCode: selected })
      setIssuedId(t.id)
    } finally {
      setBusy(false)
    }
  }

  async function cancel() {
    if (!ticket || busy) return
    setBusy(true)
    try {
      await api.cancelClient(ticket.id)
      setIssuedId(null)
      setSelected(null)
    } finally {
      setBusy(false)
    }
  }

  function reset() {
    setIssuedId(null)
    setSelected(null)
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6">
      <div className="mb-6">
        <h1 className="text-[28px] font-bold tracking-tight">Электронная очередь</h1>
        <p className="mt-1 text-[15px] text-[#6E6E73] dark:text-[#98989D]">Выберите услугу и получите талон на обслуживание</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-5">
          {!ticket ? (
            <GlassCard className="p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-[18px] font-bold tracking-tight">Выберите услугу</h2>
                <span className="pill tone-info"><Users size={13} /> {waitingCount} в очереди</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {SERVICES.map((svc) => {
                  const active = selected === svc.code
                  return (
                    <button
                      key={svc.code}
                      type="button"
                      onClick={() => setSelected(svc.code)}
                      className={`glass-soft lift flex items-start gap-3 p-4 text-left transition ${active ? 'ring-2 ring-[#3B8ED0] dark:ring-[#5EB3F6]' : ''}`}
                    >
                      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${active ? 'bg-[#3B8ED0]/18 text-[#2574B8] dark:bg-[#3B8ED0]/26 dark:text-[#5EB3F6]' : 'bg-black/[0.05] text-[#6E6E73] dark:bg-white/[0.06] dark:text-[#98989D]'}`}>
                        <ServiceIcon name={svc.icon} size={20} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[15px] font-semibold leading-snug">{svc.short}</span>
                        <span className="mt-0.5 block truncate text-[12px] text-[#8E8E93] dark:text-[#8E8E93]">{svc.description}</span>
                        <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#6E6E73] dark:text-[#98989D]">
                          <Clock size={11} /> ≈ {svc.avgMinutes} мин
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>
              <button type="button" className="btn btn-primary btn-lg mt-5 w-full" disabled={!selected || busy} onClick={issue}>
                <Ticket size={18} />
                {busy ? 'Регистрация…' : 'Получить талон'}
              </button>
            </GlassCard>
          ) : (
            <GlassCard className="glass-strong p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-[13px] font-medium uppercase tracking-wide text-[#6E6E73] dark:text-[#98989D]">Ваш талон</p>
                  <p className="ticket-number mt-2">{ticket.ticketNumber}</p>
                  <p className="mt-2 text-[17px] font-semibold">{serviceByCode[ticket.serviceCode]?.title}</p>
                  <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D]">{ticket.clientName}</p>
                </div>
                <TicketStatusPill status={ticket.status} />
              </div>

              <div className="mt-6">
                <Timeline ticket={ticket} />
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="glass-inset rounded-2xl p-3">
                  <p className="text-[11px] text-[#8E8E93] dark:text-[#8E8E93]">Регистрация</p>
                  <p className="tabular mt-1 text-[13px] font-semibold">{formatDateTime(ticket.createdAt)}</p>
                </div>
                <div className="glass-inset rounded-2xl p-3">
                  <p className="text-[11px] text-[#8E8E93] dark:text-[#8E8E93]">Позиция</p>
                  <p className="tabular mt-1 text-[13px] font-semibold">{position ? `${position}` : ticket.status === 'REGISTERED' ? '—' : '—'}</p>
                </div>
                <div className="glass-inset rounded-2xl p-3">
                  <p className="text-[11px] text-[#8E8E93] dark:text-[#8E8E93]">Окно</p>
                  <p className="tabular mt-1 text-[13px] font-semibold">{ticket.windowId ?? '—'}</p>
                </div>
                <div className="glass-inset rounded-2xl p-3">
                  <p className="text-[11px] text-[#8E8E93] dark:text-[#8E8E93]">Ожидание</p>
                  <p className="tabular mt-1 text-[13px] font-semibold">{formatWait(waitSec(ticket, now))}</p>
                </div>
              </div>

              {position != null && (
                <p className="mt-4 text-[14px] text-[#6E6E73] dark:text-[#98989D]">
                  Перед вами <span className="font-semibold t-ink">{position - 1}</span> {position - 1 === 1 ? 'человек' : position - 1 < 5 ? 'человека' : 'человек'} в очереди на эту услугу.
                </p>
              )}

              <div className="mt-6 flex flex-wrap gap-3">
                {(ticket.status === 'REGISTERED' || ticket.status === 'CALLED') && (
                  <button type="button" className="btn btn-danger" disabled={busy} onClick={cancel}>
                    <X size={16} /> Отменить талон
                  </button>
                )}
                <button type="button" className="btn btn-ghost" onClick={reset}>
                  <RotateCcw size={16} /> Новая регистрация
                </button>
              </div>
            </GlassCard>
          )}
        </div>

        <div className="flex flex-col gap-5">
          <GlassCard className="p-5">
            <h2 className="mb-3 flex items-center gap-2 text-[16px] font-bold"><Info size={17} className="t-brand" /> Как это работает</h2>
            <ol className="flex flex-col gap-3 text-[13px] text-[#6E6E73] dark:text-[#98989D]">
              <li className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#3B8ED0]/12 text-[11px] font-bold text-[#2574B8] dark:bg-[#3B8ED0]/20 dark:text-[#5EB3F6]">1</span>Выберите нужную услугу</li>
              <li className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#3B8ED0]/12 text-[11px] font-bold text-[#2574B8] dark:bg-[#3B8ED0]/20 dark:text-[#5EB3F6]">2</span>Получите талон с номером</li>
              <li className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#3B8ED0]/12 text-[11px] font-bold text-[#2574B8] dark:bg-[#3B8ED0]/20 dark:text-[#5EB3F6]">3</span>Следите за статусом на экране</li>
              <li className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#3B8ED0]/12 text-[11px] font-bold text-[#2574B8] dark:bg-[#3B8ED0]/20 dark:text-[#5EB3F6]">4</span>Подойдите к указанному окну</li>
            </ol>
          </GlassCard>

          <GlassCard className="p-5">
            <h2 className="mb-3 flex items-center gap-2 text-[16px] font-bold"><ListOrdered size={17} className="t-brand" /> Сейчас обслуживаются</h2>
            {activeNow.length ? (
              <div className="flex flex-col gap-2">
                {activeNow.slice(0, 5).map((t) => <TicketRow key={t.id} ticket={t} now={now} showWindow compact />)}
              </div>
            ) : (
              <EmptyState icon={Ticket} title="Нет активных талонов" text="Все окна свободны" />
            )}
          </GlassCard>
        </div>
      </div>
    </div>
  )
}
