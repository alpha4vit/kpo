import { useState } from 'react'
import { Link } from 'react-router-dom'
import { KeyRound } from 'lucide-react'
import { useAuth, ROLE_KEYS } from '../auth/AuthContext.jsx'

const META = {
  operator: {
    title: 'Рабочее место оператора',
    subtitle: 'Введите операторский ключ, чтобы открыть смену',
  },
  admin: {
    title: 'Панель администратора',
    subtitle: 'Введите ключ администратора для доступа к диспетчеру',
  },
}

export default function AccessGate({ role }) {
  const { login } = useAuth()
  const meta = META[role] ?? META.operator
  const [key, setKey] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function submit(e) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    const ok = login(role, key)
    setBusy(false)
    if (ok) {
      setError('')
      setKey('')
    } else {
      setError('Неверный ключ. Проверьте и попробуйте ещё раз.')
    }
  }

  return (
    <div className="mx-auto flex min-h-[72vh] max-w-md items-center px-4 py-10">
      <form onSubmit={submit} className="glass-strong w-full p-7">
        <span className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-3xl bg-[#3B8ED0]/12 text-[#2574B8] dark:bg-[#3B8ED0]/20 dark:text-[#5EB3F6]">
          <KeyRound size={24} strokeWidth={2} />
        </span>
        <h1 className="text-center text-[22px] font-bold tracking-tight">{meta.title}</h1>
        <p className="mt-1 text-center text-[13px] text-[#6E6E73] dark:text-[#98989D]">{meta.subtitle}</p>

        <label className="mt-6 block text-[12px] font-semibold uppercase tracking-wide text-[#8E8E93] dark:text-[#8E8E93]">
          Ключ доступа
        </label>
        <input
          className="field mt-2"
          type="text"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="Например, OP-0000"
          autoComplete="off"
          autoFocus
          spellCheck={false}
        />
        {error && <p className="mt-2 text-[13px] font-medium text-[#FF453A]">{error}</p>}

        <button type="submit" className="btn btn-primary mt-4 w-full" disabled={busy || !key.trim()}>
          {busy ? 'Проверка…' : 'Войти'}
        </button>

        <p className="mt-4 text-center text-[12px] text-[#8E8E93] dark:text-[#8E8E93]">
          Демо-ключ: <span className="tabular font-semibold t-ink">{ROLE_KEYS[role]}</span>
        </p>
        <p className="mt-3 text-center">
          <Link to="/client" className="text-[13px] font-medium t-brand-ink hover:underline">
            Вернуться к клиентскому окну
          </Link>
        </p>
      </form>
    </div>
  )
}
