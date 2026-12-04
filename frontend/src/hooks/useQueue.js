import { useSyncExternalStore, useEffect, useState } from 'react'
import { getSnapshot, subscribeQueue } from '../api/client.js'

export function useQueue() {
  return useSyncExternalStore(subscribeQueue, getSnapshot)
}

export function useNow(stepMs = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), stepMs)
    return () => clearInterval(id)
  }, [stepMs])
  return now
}
