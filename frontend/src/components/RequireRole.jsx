import { Navigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

export default function RequireRole({ role, roles, children }) {
  const { user, isLoading } = useAuth()

  if (isLoading) return null

  const allowed = roles
    ? roles.includes(user?.role)
    : !role || user?.role === role

  if (!user || !allowed) {
    return <Navigate to="/dashboard" replace />
  }
  return children
}
