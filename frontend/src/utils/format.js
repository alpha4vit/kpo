const pad = (n) => String(n).padStart(2, '0')

export function formatTime(ts) {
  if (!ts) return '—'
  const d = new Date(ts)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function formatDateTime(ts) {
  if (!ts) return '—'
  const d = new Date(ts)
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${formatTime(ts)}`
}

export function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${pad(m)}:${pad(r)}`
}

export function formatWait(sec) {
  const s = Math.max(0, Math.floor(sec))
  if (s < 60) return `${s} сек`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} мин`
  const h = Math.floor(m / 60)
  const rm = m % 60
  return rm ? `${h} ч ${rm} мин` : `${h} ч`
}

export function plural(n, one, few, many) {
  const abs = Math.abs(n) % 100
  const d = abs % 10
  if (abs > 10 && abs < 20) return many
  if (d > 1 && d < 5) return few
  if (d === 1) return one
  return many
}

export function ticketStatusMeta(status) {
  switch (status) {
    case 'REGISTERED': return { label: 'В очереди', tone: 'neutral' }
    case 'CALLED': return { label: 'Вызван', tone: 'info' }
    case 'SERVING': return { label: 'Обслуживается', tone: 'busy' }
    case 'COMPLETED': return { label: 'Завершён', tone: 'free' }
    case 'CANCELLED': return { label: 'Отменён', tone: 'break' }
    case 'ERROR': return { label: 'Ошибка', tone: 'error' }
    default: return { label: status, tone: 'neutral' }
  }
}

export function windowStatusMeta(status) {
  switch (status) {
    case 'FREE': return { label: 'Свободно', tone: 'free', dot: 'dot-free' }
    case 'BUSY': return { label: 'Занято', tone: 'busy', dot: 'dot-busy dot-pulse' }
    case 'BREAK': return { label: 'Перерыв', tone: 'break', dot: 'dot-break' }
    case 'ERROR': return { label: 'Ошибка', tone: 'error', dot: 'dot-error' }
    default: return { label: status, tone: 'neutral', dot: 'dot-break' }
  }
}

export function resultMeta(result) {
  if (result === 'SUCCESS') return { label: 'Успешно', tone: 'free' }
  if (result === 'ERROR') return { label: 'Ошибка', tone: 'error' }
  return { label: '—', tone: 'neutral' }
}
