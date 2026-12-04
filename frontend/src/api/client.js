import { SERVICES, serviceByCode } from '../data/services.js'
import * as store from '../store/queueStore.js'

const API = ''

let ws = null
let wsRetry = 0
let pollTimer = null
let started = false

function applyState(state) {
  if (state) store.replaceState(state)
}

async function apiFetch(path, options = {}) {
  const res = await fetch(`${API}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`API ${path} failed: ${res.status} ${text}`)
  }
  return res.json()
}

async function mutate(path, body) {
  const data = await apiFetch(path, {
    method: 'POST',
    body: body === undefined ? '{}' : JSON.stringify(body),
  })
  applyState(data.state)
  return data.result ?? null
}

async function refresh() {
  try {
    const state = await apiFetch('/api/state')
    applyState(state)
  } catch {
    // backend offline — keep last known state
  }
}

function connectWs() {
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return
  const proto = location.protocol === 'https:' ? 'wss' : 'ws'
  try {
    ws = new WebSocket(`${proto}://${location.host}/ws/queue`)
  } catch {
    scheduleRetry()
    return
  }
  ws.onopen = () => { wsRetry = 0 }
  ws.onmessage = (ev) => {
    try {
      const msg = JSON.parse(ev.data)
      if (msg.state) applyState(msg.state)
    } catch { /* ignore malformed frames */ }
  }
  ws.onclose = () => scheduleRetry()
  ws.onerror = () => ws?.close()
}

function scheduleRetry() {
  ws = null
  const delay = Math.min(8000, 500 * 2 ** wsRetry++)
  setTimeout(connectWs, delay)
}

/** Idempotent bootstrap: initial state fetch + WS + safety polling. */
export function startLiveSync() {
  if (started) return
  started = true
  void refresh()
  connectWs()
  pollTimer = setInterval(refresh, 5000)
}

export function stopLiveSync() {
  started = false
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null }
  ws?.close()
  ws = null
}

// ---- API surface (contract-compatible with the previous mock client) ----

export async function getServices() {
  return SERVICES
}

export async function getState() {
  return store.getSnapshot()
}

export async function createClient(payload) {
  return mutate('/api/tickets', { serviceCode: payload.serviceCode, clientName: payload.clientName })
}

export async function callNext(windowId) {
  return mutate(`/api/windows/${windowId}/call-next`)
}

export async function startService(windowId) {
  return mutate(`/api/windows/${windowId}/start`)
}

export async function skipClient(windowId) {
  return mutate(`/api/windows/${windowId}/skip`)
}

export async function completeService(windowId, result) {
  return mutate(`/api/windows/${windowId}/complete`, { result })
}

export async function cancelClient(ticketId) {
  return mutate(`/api/tickets/${ticketId}/cancel`)
}

export async function setWindowStatus(windowId, status) {
  return mutate(`/api/windows/${windowId}/status`, { status })
}

export async function claimWindow(windowId, operatorName) {
  return mutate(`/api/windows/${windowId}/claim`, { operatorName })
}

export async function releaseWindow(windowId) {
  return mutate(`/api/windows/${windowId}/release`)
}

export async function simulateClient() {
  return mutate('/api/simulate')
}

export async function resetDemo() {
  return mutate('/api/reset')
}

export function subscribeQueue(listener) {
  startLiveSync()
  return store.subscribe(listener)
}

export function getSnapshot() {
  return store.getSnapshot()
}

export function getMetricsStream(onUpdate) {
  startLiveSync()
  const unsub = store.subscribe(() => onUpdate(store.getSnapshot()))
  const id = setInterval(() => onUpdate(store.getSnapshot()), 2000)
  return () => {
    unsub()
    clearInterval(id)
  }
}

export { SERVICES, serviceByCode }
