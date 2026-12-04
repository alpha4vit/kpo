import { ticketStatusMeta, windowStatusMeta, resultMeta } from '../utils/format.js'

export function Pill({ tone = 'neutral', children, className = '' }) {
  return <span className={`pill tone-${tone} ${className}`}>{children}</span>
}

export function TicketStatusPill({ status }) {
  const m = ticketStatusMeta(status)
  return <Pill tone={m.tone}>{m.label}</Pill>
}

export function WindowStatusPill({ status }) {
  const m = windowStatusMeta(status)
  return (
    <Pill tone={m.tone}>
      <span className={`dot ${m.dot}`} />
      {m.label}
    </Pill>
  )
}

export function ResultPill({ result }) {
  const m = resultMeta(result)
  return <Pill tone={m.tone}>{m.label}</Pill>
}

export function GlassCard({ children, className = '', hover = false }) {
  return <div className={`glass ${hover ? 'lift' : ''} ${className}`}>{children}</div>
}

export function SectionTitle({ title, meta, action }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div>
        <h2 className="text-[18px] font-bold tracking-tight">{title}</h2>
        {meta && <p className="mt-0.5 text-[13px] text-[#6E6E73] dark:text-[#98989D]">{meta}</p>}
      </div>
      {action}
    </div>
  )
}

export function KpiCard({ icon: Icon, label, value, sub, tone = 'info' }) {
  return (
    <div className="glass lift p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-[#6E6E73] dark:text-[#98989D]">{label}</p>
          <p className="kpi-num mt-1">{value}</p>
          {sub && <p className="mt-1 text-[12px] text-[#8E8E93] dark:text-[#8E8E93]">{sub}</p>}
        </div>
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl border tone-${tone}`}>
          <Icon size={20} strokeWidth={2} />
        </span>
      </div>
    </div>
  )
}

export function EmptyState({ icon: Icon, title, text, compact = false }) {
  return (
    <div className={`glass-inset flex flex-col items-center justify-center gap-3 text-center ${compact ? 'px-4 py-6' : 'px-6 py-10'}`}>
      {Icon && <span className="grid h-14 w-14 place-items-center rounded-3xl bg-[#3B8ED0]/10 text-[#3B8ED0] dark:bg-[#3B8ED0]/18 dark:text-[#5EB3F6]"><Icon size={compact ? 24 : 26} strokeWidth={1.8} /></span>}
      <p className={`font-semibold ${compact ? 'text-[15px]' : 'text-[16px]'}`}>{title}</p>
      {text && <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D]">{text}</p>}
    </div>
  )
}
