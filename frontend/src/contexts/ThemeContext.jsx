import { createContext, useCallback, useContext, useEffect, useState } from 'react'

const ThemeContext = createContext({ dark: false, toggleTheme: () => {} })

function getInitial() {
  try {
    const saved = localStorage.getItem('queue-theme')
    if (saved === 'dark' || saved === 'light') return saved === 'dark'
  } catch {}
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
}

export function ThemeProvider({ children }) {
  const [dark, setDark] = useState(getInitial)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    try { localStorage.setItem('queue-theme', dark ? 'dark' : 'light') } catch {}
  }, [dark])

  const toggleTheme = useCallback(() => {
    setDark((d) => {
      const next = !d
      const root = document.documentElement
      root.classList.add('theme-anim')
      setTimeout(() => root.classList.remove('theme-anim'), 420)
      return next
    })
  }, [])

  return <ThemeContext.Provider value={{ dark, toggleTheme }}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  return useContext(ThemeContext)
}
