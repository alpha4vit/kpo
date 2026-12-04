import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../contexts/ThemeContext.jsx'

export default function ThemeToggle() {
  const { dark, toggleTheme } = useTheme()
  return (
    <button
      type="button"
      onClick={toggleTheme}
      role="switch"
      aria-checked={dark}
      aria-label="Тёмная тема"
      className="glass-soft grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#6E6E73] transition hover:text-[#1C1C1E] dark:text-[#98989D] dark:hover:text-[#F5F5F7]"
    >
      {dark ? <Moon size={17} strokeWidth={2.2} className="text-[#5EB3F6]" /> : <Sun size={18} strokeWidth={2.2} className="text-amber-500" />}
    </button>
  )
}
