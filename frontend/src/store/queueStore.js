import { createInitialState } from '../data/mock.js'
import { SERVICES, serviceByCode, SERVICE_LETTER } from '../data/services.js'

let state = createInitialState()
const listeners = new Set()

function emit() {
  listeners.forEach((l) => l())
}

export function getSnapshot() {
  return state
}

export function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Replace the whole snapshot with server state (REST/WS hydration). */
export function replaceState(next) {
  if (!next || typeof next !== 'object') return
  state = next
  emit()
}

function update(mutator) {
  const next = structuredClone(state)
  const result = mutator(next)
  state = next
  emit()
  return result
}

function now() {
  return Date.now()
}

function addEvent(s, type, text, tone) {
  s.eventSeq += 1
  s.events.unshift({ id: `e${s.eventSeq}`, time: now(), type, text, tone })
  if (s.events.length > 80) s.events.length = 80
}

function serviceTitle(code) {
  return serviceByCode[code]?.short ?? code
}

function recomputeWindowStatus(s, windowId) {
  const w = s.windows.find((x) => x.id === windowId)
  if (!w) return
  if (w.status === 'BREAK' || w.status === 'ERROR') return
  const hasActive = s.tickets.some((t) => t.windowId === windowId && (t.status === 'CALLED' || t.status === 'SERVING'))
  w.status = w.occupiedBy || hasActive ? 'BUSY' : 'FREE'
}

export function createClient(serviceCode, clientName) {
  const svc = serviceByCode[serviceCode]
  if (!svc) throw new Error('Неизвестная услуга')
  return update((s) => {
    s.ticketSeq += 1
    const seq = (s.counters[serviceCode] = (s.counters[serviceCode] ?? 0) + 1)
    const letter = SERVICE_LETTER[serviceCode] ?? 'X'
    const ticketNumber = `${letter}-${String(seq).padStart(3, '0')}`
    const ticket = {
      id: `t${s.ticketSeq}`,
      ticketNumber,
      serviceCode,
      status: 'REGISTERED',
      clientName: clientName || `Клиент ${s.ticketSeq}`,
      createdAt: now(),
      calledAt: null,
      servedAt: null,
      completedAt: null,
      windowId: null,
      result: null,
    }
    s.tickets.push(ticket)
    addEvent(s, 'registration', `Зарегистрирован талон ${ticketNumber} (${svc.short})`, 'neutral')
    return ticket
  })
}

export function callNext(windowId) {
  return update((s) => {
    const w = s.windows.find((x) => x.id === windowId)
    if (!w || w.status === 'BREAK' || w.status === 'ERROR' || !w.occupiedBy) return null
    const active = s.tickets.find((t) => t.windowId === windowId && (t.status === 'CALLED' || t.status === 'SERVING'))
    if (active) return active
    const next = s.tickets
      .filter((t) => t.status === 'REGISTERED' && (!w.services || w.services.includes(t.serviceCode)))
      .sort((a, b) => a.createdAt - b.createdAt)[0]
    if (!next) return null
    next.status = 'CALLED'
    next.windowId = windowId
    next.calledAt = now()
    w.status = 'BUSY'
    addEvent(s, 'call', `Талон ${next.ticketNumber} вызван на ${w.name}`, 'info')
    return next
  })
}

export function startService(windowId) {
  return update((s) => {
    const t = s.tickets.find((x) => x.windowId === windowId && x.status === 'CALLED')
    if (!t) return null
    t.status = 'SERVING'
    t.servedAt = now()
    addEvent(s, 'start', `Начато обслуживание ${t.ticketNumber} на окне ${windowId.slice(1)}`, 'busy')
    return t
  })
}

export function skipClient(windowId) {
  return update((s) => {
    const t = s.tickets.find((x) => x.windowId === windowId && x.status === 'CALLED')
    if (!t) return null
    t.status = 'REGISTERED'
    t.windowId = null
    t.calledAt = null
    recomputeWindowStatus(s, windowId)
    addEvent(s, 'skip', `Клиент ${t.ticketNumber} не подошёл, возвращён в очередь`, 'neutral')
    return t
  })
}

export function completeService(windowId, result = 'SUCCESS') {
  return update((s) => {
    const t = s.tickets.find((x) => x.windowId === windowId && x.status === 'SERVING')
    if (!t) return null
    t.status = 'COMPLETED'
    t.completedAt = now()
    t.result = result
    recomputeWindowStatus(s, windowId)
    addEvent(s, result === 'SUCCESS' ? 'complete' : 'error', `Талон ${t.ticketNumber} ${result === 'SUCCESS' ? 'завершён' : 'завершён с ошибкой'} на окне ${windowId.slice(1)}`, result === 'SUCCESS' ? 'free' : 'error')
    return t
  })
}

export function cancelClient(ticketId) {
  return update((s) => {
    const t = s.tickets.find((x) => x.id === ticketId)
    if (!t || (t.status !== 'REGISTERED' && t.status !== 'CALLED')) return null
    const windowId = t.windowId
    t.status = 'CANCELLED'
    t.completedAt = now()
    if (windowId) recomputeWindowStatus(s, windowId)
    addEvent(s, 'cancel', `Талон ${t.ticketNumber} отменён клиентом`, 'neutral')
    return t
  })
}

export function setWindowStatus(windowId, status) {
  return update((s) => {
    const w = s.windows.find((x) => x.id === windowId)
    if (!w) return null
    w.status = status
    if (status === 'FREE' || status === 'BUSY') recomputeWindowStatus(s, windowId)
    addEvent(s, 'window', `Окно ${w.number} переведено в статус ${w.status}`, w.status === 'ERROR' ? 'error' : w.status === 'BREAK' ? 'neutral' : 'info')
    return w
  })
}

export function claimWindow(windowId, operatorName = 'Оператор') {
  return update((s) => {
    const w = s.windows.find((x) => x.id === windowId)
    if (!w || w.status === 'BREAK' || w.status === 'ERROR' || w.occupiedBy) return null
    w.occupiedBy = operatorName
    w.operator = operatorName
    w.status = 'BUSY'
    addEvent(s, 'window', `Окно ${w.number} занято: ${operatorName}`, 'info')
    return w
  })
}

export function releaseWindow(windowId) {
  return update((s) => {
    const w = s.windows.find((x) => x.id === windowId)
    if (!w) return null
    const hasActive = s.tickets.some((t) => t.windowId === windowId && (t.status === 'CALLED' || t.status === 'SERVING'))
    if (hasActive) return null
    const name = w.operator ?? w.occupiedBy ?? 'оператор'
    w.occupiedBy = null
    w.operator = null
    w.status = 'FREE'
    addEvent(s, 'window', `Окно ${w.number} освобождено (${name})`, 'neutral')
    return w
  })
}

export function simulateClient() {
  const svc = SERVICES[Math.floor(Math.random() * SERVICES.length)]
  return createClient(svc.code)
}

export function resetDemo() {
  update((s) => {
    const fresh = createInitialState()
    Object.keys(s).forEach((k) => delete s[k])
    Object.assign(s, fresh)
  })
}

export { SERVICES, serviceByCode, serviceTitle }
