import { createContext, useCallback, useContext, useEffect, useState } from 'react'

export const ROLE_KEYS = {
  operator: 'OP-7319',
  admin: 'ADM-2048',
}

const STORAGE_KEY = 'queue-auth'
const AuthContext = createContext({ sessions: {}, hasAccess: () => false, login: () => false, logout: () => {} })

function readSessions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function AuthProvider({ children }) {
  const [sessions, setSessions] = useState(readSessions)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions))
    } catch {}
  }, [sessions])

  const hasAccess = useCallback((role) => Boolean(sessions[role]), [sessions])

  const login = useCallback((role, key) => {
    const expected = ROLE_KEYS[role]
    if (!expected) return false
    if (String(key ?? '').trim().toUpperCase() !== expected) return false
    setSessions((s) => ({ ...s, [role]: Date.now() }))
    return true
  }, [])

  const logout = useCallback((role) => {
    setSessions((s) => {
      const next = { ...s }
      if (role) delete next[role]
      else Object.keys(next).forEach((k) => delete next[k])
      return next
    })
  }, [])

  return (
    <AuthContext.Provider value={{ sessions, hasAccess, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
