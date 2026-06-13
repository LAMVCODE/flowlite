import { NavLink } from 'react-router-dom'
import { BarChart2, CheckSquare, FileText, LayoutDashboard, Tag, Users, X } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'

function NavItem({ to, label, Icon }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
          isActive
            ? 'bg-slate-700 text-white'
            : 'text-slate-400 hover:bg-slate-800 hover:text-white'
        }`
      }
    >
      <Icon className="h-4 w-4 flex-shrink-0" />
      {label}
    </NavLink>
  )
}

function getInitials(name = '') {
  return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
}

const ROL_LABELS = {
  admin: 'Administrador',
  requester: 'Solicitante',
  approver: 'Aprobador',
  auditor: 'Auditor',
}

export default function Sidebar({ open, onClose }) {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const canSeeReports = user?.role === 'admin' || user?.role === 'auditor'
  const canApprove = user?.role === 'admin' || user?.role === 'approver'

  return (
    <aside
      className={`
        fixed lg:static inset-y-0 left-0 z-30 w-60 flex-shrink-0
        bg-slate-900 flex flex-col
        transform transition-transform duration-200 ease-in-out
        ${open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}
    >
      <div className="flex items-center justify-between h-16 px-4 border-b border-slate-700">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold text-sm">
            FL
          </div>
          <span className="text-white font-semibold text-sm">FlowLite</span>
        </div>
        <button onClick={onClose} className="lg:hidden text-slate-400 hover:text-white p-1">
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        <NavItem to="/dashboard" label="Dashboard" Icon={LayoutDashboard} />
        <NavItem to="/requests" label="Mis solicitudes" Icon={FileText} />
        {canApprove && (
          <NavItem to="/approvals" label="Bandeja de aprobación" Icon={CheckSquare} />
        )}
        {(isAdmin || canSeeReports) && (
          <>
            <p className="mt-5 mb-1 px-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Admin
            </p>
            {isAdmin && <NavItem to="/admin/users" label="Usuarios" Icon={Users} />}
            {isAdmin && <NavItem to="/admin/request-types" label="Tipos de solicitud" Icon={Tag} />}
            <NavItem to="/admin/reports" label="Reportes" Icon={BarChart2} />
          </>
        )}
      </nav>

      <div className="p-3 border-t border-slate-700">
        <div className="flex items-center gap-2 px-3 py-2">
          <div className="h-7 w-7 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-semibold flex-shrink-0">
            {getInitials(user?.name)}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-white truncate">{user?.name}</p>
            <p className="text-xs text-slate-400">{ROL_LABELS[user?.role] || user?.role}</p>
          </div>
        </div>
      </div>
    </aside>
  )
}
