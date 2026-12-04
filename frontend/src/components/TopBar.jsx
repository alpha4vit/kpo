import { useLocation } from 'react-router-dom'
import { LogOut, Ticket } from 'lucide-react'
import ThemeToggle from './ThemeToggle.jsx'
import { useAuth } from '../auth/AuthContext.jsx'

const SECTION_LABELS = [
  { match: (p) => p.startsWith('/operator'), label: 'Рабочее место оператора' },
  { match: (p) => p.startsWith('/admin') || p.startsWith('/dispatcher'), label: 'Панель администратора' },
  { match: () => true, label: 'Клиентское окно' },
]

export default function TopBar() {
  const { pathname } = useLocation()
  const { sessions, logout } = useAuth()
  const hasSession = Object.keys(sessions).length > 0
  const isProtectedRoute = pathname.startsWith('/operator') || pathname.startsWith('/admin') || pathname.startsWith('/dispatcher')
  const section = SECTION_LABELS.find((s) => s.match(pathname))?.label ?? 'Клиентское окно'

  return (
    <header className="sticky top-0 z-40 px-4 pt-4 sm:px-6">
      <div className="glass-strong mx-auto flex h-14 max-w-[1400px] items-center justify-between gap-3 rounded-full px-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-[#3B8ED0]/12 text-[#3B8ED0] dark:bg-[#3B8ED0]/20 dark:text-[#5EB3F6]">
            <Ticket size={18} strokeWidth={2.2} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold tracking-tight">Электронная очередь</p>
            <p className="truncate text-[12px] text-[#6E6E73] dark:text-[#98989D]">{section}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {hasSession && isProtectedRoute && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => logout()}>
              <LogOut size={14} strokeWidth={2.1} />
              Выйти
            </button>
          )}
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}
