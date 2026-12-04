import {
  PiggyBank, HandCoins, CreditCard, Home, Lock, QrCode, Banknote,
  ArrowLeftRight, RefreshCcw, Ticket,
} from 'lucide-react'

const MAP = {
  PiggyBank, HandCoins, CreditCard, Home, Lock, QrCode, Banknote,
  ArrowLeftRight, RefreshCcw,
}

export default function ServiceIcon({ name, size = 22, className = '' }) {
  const Icon = MAP[name] ?? Ticket
  return <Icon size={size} strokeWidth={1.9} className={className} />
}
