import { serviceByCode } from '../data/services.js'

export function serviceTitle(code) {
  return serviceByCode[code]?.short ?? code
}

export function serviceQueue(state, serviceCode) {
  return state.tickets
    .filter((t) => t.serviceCode === serviceCode && t.status === 'REGISTERED')
    .sort((a, b) => a.createdAt - b.createdAt)
}

export function windowTickets(state, windowId) {
  return state.tickets
    .filter((t) => t.windowId === windowId && (t.status === 'CALLED' || t.status === 'SERVING'))
    .sort((a, b) => (a.calledAt ?? a.createdAt) - (b.calledAt ?? b.createdAt))
}

export function nextTickets(state, limit = 8) {
  return state.tickets
    .filter((t) => t.status === 'REGISTERED')
    .sort((a, b) => a.createdAt - b.createdAt)
    .slice(0, limit)
}

export function completedToday(state) {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  return state.tickets.filter((t) => t.status === 'COMPLETED' && t.completedAt >= start.getTime())
}

export function waitSeconds(ticket, nowTs = Date.now()) {
  if (ticket.status === 'REGISTERED') return Math.max(0, Math.floor((nowTs - ticket.createdAt) / 1000))
  if (ticket.status === 'CALLED') return Math.max(0, Math.floor((nowTs - (ticket.calledAt ?? ticket.createdAt)) / 1000))
  if (ticket.status === 'SERVING') return Math.max(0, Math.floor((nowTs - (ticket.servedAt ?? ticket.createdAt)) / 1000))
  if (ticket.completedAt) return Math.max(0, Math.floor((ticket.completedAt - ticket.createdAt) / 1000))
  return 0
}

export function queueMetrics(state, nowTs = Date.now()) {
  const registered = state.tickets.filter((t) => t.status === 'REGISTERED')
  const serving = state.tickets.filter((t) => t.status === 'SERVING')
  const done = completedToday(state)
  const waits = registered.map((t) => waitSeconds(t, nowTs))
  const services = done.filter((t) => t.servedAt && t.completedAt).map((t) => (t.completedAt - t.servedAt) / 1000)
  return {
    waiting: registered.length,
    serving: serving.length,
    called: state.tickets.filter((t) => t.status === 'CALLED').length,
    avgWait: waits.length ? Math.round(waits.reduce((a, b) => a + b, 0) / waits.length) : 0,
    maxWait: waits.length ? Math.max(...waits) : 0,
    servedToday: done.length,
    activeWindows: state.windows.filter((w) => w.status === 'BUSY').length,
    freeWindows: state.windows.filter((w) => w.status === 'FREE').length,
    avgService: services.length ? Math.round(services.reduce((a, b) => a + b, 0) / services.length) : 0,
  }
}

export function byService(state) {
  const map = new Map()
  for (const svc of Object.values(serviceByCode)) {
    const list = serviceQueue(state, svc.code)
    map.set(svc.code, { service: svc, count: list.length, oldest: list[0] ?? null })
  }
  return [...map.values()].filter((x) => x.count > 0 || true)
}
