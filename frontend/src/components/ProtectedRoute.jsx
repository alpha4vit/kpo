import { useAuth } from '../auth/AuthContext.jsx'
import AccessGate from './AccessGate.jsx'

export default function ProtectedRoute({ role, children }) {
  const { hasAccess } = useAuth()
  if (!hasAccess(role)) return <AccessGate role={role} />
  return children
}
