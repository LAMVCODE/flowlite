import { Menu } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'

const STATIC_TITLES = {
  '/dashboard': 'Dashboard',
  '/requests/new': 'Nueva solicitud',
  '/approvals': 'Bandeja de aprobación',
  '/admin/users': 'Gestión de usuarios',
  '/admin/request-types': 'Tipos de solicitud',
  '/admin/reports': 'Reportes',
}

function getTitle(pathname, user) {
  if (pathname === '/requests') {
    return user?.role === 'admin' ? 'Todas las solicitudes' : 'Mis solicitudes'
  }
  if (/^\/requests\/[^/]+$/.test(pathname)) {
    return 'Detalle de solicitud'
  }
  return STATIC_TITLES[pathname] ?? 'FlowLite'
}

export default function TopBar({ onMenuClick }) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const title = getTitle(location.pathname, user)

  return (
    <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-4 lg:px-6 flex-shrink-0">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="lg:hidden p-1 text-gray-500 hover:text-gray-700 rounded"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="text-base font-semibold text-gray-900">{title}</h1>
      </div>
      <div className="flex items-center gap-4">
        <span className="hidden sm:block text-sm text-gray-600">{user?.name}</span>
        <button onClick={logout} className="text-sm text-red-600 hover:text-red-700 font-medium">
          Salir
        </button>
      </div>
    </header>
  )
}
