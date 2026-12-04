import { TicketStatusPill, WindowStatusPill } from './ui.jsx'
import ServiceIcon from './ServiceIcon.jsx'
import { serviceByCode } from '../data/services.js'
import { formatTime, formatWait, ticketStatusMeta, windowStatusMeta } from '../utils/format.js'
import { waitSeconds as waitSec } from '../store/selectors.js'

export function TicketRow({ ticket, now, showWindow = false, compact = false }) {
  const svc = serviceByCode[ticket.serviceCode]
  const wait = waitSec(ticket, now)
  return (
    <div className={`glass-inset flex items-center gap-3 ${compact ? 'px-3 py-2.5' : 'px-4 py-3'}`}>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[#3B8ED0]/10 text-[#3B8ED0] dark:bg-[#3B8ED0]/18 dark:text-[#5EB3F6]">
        <ServiceIcon name={svc?.icon} size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="tabular text-[16px] font-bold tracking-tight">{ticket.ticketNumber}</span>
          <TicketStatusPill status={ticket.status} />
        </div>
        <p className="truncate text-[12px] text-[#6E6E73] dark:text-[#98989D]">
          {svc?.short} · {ticket.clientName}
          {showWindow && ticket.windowId && ` · ${ticket.windowId}`}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="tabular text-[13px] font-semibold">{formatWait(wait)}</p>
        <p className="text-[11px] text-[#8E8E93] dark:text-[#8E8E93]">{formatTime(ticket.createdAt)}</p>
      </div>
    </div>
  )
}

export function WindowCard({ window, currentTicket, queueLength, avgService }) {
  const meta = windowStatusMeta(window.status)
  return (
    <div className="glass lift p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-[#6E6E73] dark:text-[#98989D]">{window.name}</p>
          <p className="text-[18px] font-bold tracking-tight">{window.operator ?? 'Не назначено'}</p>
        </div>
        <WindowStatusPill status={window.status} />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        <div className="glass-inset rounded-2xl px-2 py-2.5">
          <p className="kpi-num-sm">{currentTicket ? currentTicket.ticketNumber : '—'}</p>
          <p className="text-[11px] text-[#8E8E93] dark:text-[#8E8E93]">талон</p>
        </div>
        <div className="glass-inset rounded-2xl px-2 py-2.5">
          <p className="kpi-num-sm">{queueLength}</p>
          <p className="text-[11px] text-[#8E8E93] dark:text-[#8E8E93]">в очереди</p>
        </div>
        <div className="glass-inset rounded-2xl px-2 py-2.5">
          <p className="kpi-num-sm">{avgService ? `${avgService} мин` : '—'}</p>
          <p className="text-[11px] text-[#8E8E93] dark:text-[#8E8E93]">ср. время</p>
        </div>
      </div>
      {currentTicket && (
        <p className="mt-3 truncate text-[12px] text-[#6E6E73] dark:text-[#98989D]">
          {serviceByCode[currentTicket.serviceCode]?.short} · {currentTicket.clientName}
        </p>
      )}
    </div>
  )
}

export function EventFeed({ events }) {
  const toneDot = { info: 'dot-info', free: 'dot-free', busy: 'dot-busy', error: 'dot-error', neutral: 'dot-break' }
  return (
    <div className="flex flex-col gap-2">
      {events.map((e) => (
        <div key={e.id} className="glass-inset flex items-start gap-3 px-3 py-2.5">
          <span className={`dot mt-1 ${toneDot[e.tone] ?? 'dot-break'}`} />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] leading-snug">{e.text}</p>
            <p className="mt-0.5 text-[11px] text-[#8E8E93] dark:text-[#8E8E93]">{formatTime(e.time)}</p>
          </div>
        </div>
      ))}
    </div>
  )
}

export function WaitBars({ items, now }) {
  const max = Math.max(1, ...items.map((i) => i.count))
  return (
    <div className="flex flex-col gap-2.5">
      {items.map(({ service, count, oldest }) => (
        <div key={service.code} className="glass-inset px-3 py-2.5">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <p className="truncate text-[13px] font-semibold">{service.short}</p>
            <p className="shrink-0 text-[12px] text-[#6E6E73] dark:text-[#98989D]">
              {count} {count === 1 ? 'талон' : count < 5 ? 'талона' : 'талонов'}
              {oldest && ` · ждёт ${formatWait(waitSec(oldest, now))}`}
            </p>
          </div>
          <div className="bar-track">
            <div className="bar-fill" style={{ width: `${(count / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  )
}

export function Timeline({ ticket }) {
  const steps = [
    { key: 'created', label: 'Зарегистрирован', time: ticket.createdAt },
    { key: 'called', label: 'Вызван', time: ticket.calledAt },
    { key: 'served', label: 'Обслуживается', time: ticket.servedAt },
    { key: 'done', label: ticket.status === 'CANCELLED' ? 'Отменён' : 'Завершён', time: ticket.completedAt },
  ]
  const order = { REGISTERED: 0, CALLED: 1, SERVING: 2, COMPLETED: 3, CANCELLED: 3 }
  const current = order[ticket.status] ?? 0
  const finished = ticket.status === 'COMPLETED' || ticket.status === 'CANCELLED'
  return (
    <div className="flex flex-col gap-2">
      {steps.map((s, i) => {
        const done = i < current || (i === current && finished)
        const active = i === current && !finished
        return (
          <div key={s.key} className="flex items-center gap-3">
            <span className={`grid h-7 w-7 place-items-center rounded-full text-[11px] font-bold ${
              done ? 'bg-[#34C759]/15 text-[#1E7E34] dark:bg-[#34C759]/20 dark:text-[#34D399]' :
              active ? 'bg-[#3B8ED0]/15 text-[#2574B8] dark:bg-[#3B8ED0]/22 dark:text-[#5EB3F6]' :
              'bg-black/[0.05] text-[#8E8E93] dark:bg-white/[0.06] dark:text-[#8E8E93]'
            }`}>
              {i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className={`text-[14px] font-semibold ${active ? 't-brand-ink' : done ? 't-ink' : 't-label-2'}`}>{s.label}</p>
              {s.time && <p className="text-[12px] text-[#8E8E93] dark:text-[#8E8E93]">{formatTime(s.time)}</p>}
            </div>
            {active && <span className="dot dot-busy dot-pulse" />}
          </div>
        )
      })}
    </div>
  )
}
