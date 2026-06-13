import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AlertTriangle, Calendar, CheckCircle2, ClipboardList, Clock, Plus, XCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useDashboardStats } from '../hooks/useDashboard'
import StatusBadge from '../components/requests/StatusBadge'

const STATUS_COLORS = {
  pending: '#eab308',
  approved: '#16a34a',
  rejected: '#dc2626',
  draft: '#94a3b8',
  in_correction: '#f97316',
  closed: '#2563eb',
  cancelled: '#6b7280',
}

const PRIORITY_LABELS = { low: 'Baja', medium: 'Media', high: 'Alta', urgent: 'Urgente' }

function MetricCard({ label, value, Icon, color, loading }) {
  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-5 flex items-center gap-4">
        <div className="h-11 w-11 rounded-lg bg-gray-100 animate-pulse flex-shrink-0" />
        <div className="space-y-2 flex-1">
          <div className="h-6 bg-gray-100 rounded animate-pulse w-16" />
          <div className="h-3 bg-gray-100 rounded animate-pulse w-32" />
        </div>
      </div>
    )
  }
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5 flex items-center gap-4">
      <div className={`h-11 w-11 rounded-lg flex items-center justify-center flex-shrink-0 ${color}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
        <p className="text-xs text-gray-500 mt-0.5">{label}</p>
      </div>
    </div>
  )
}

function ChartCard({ title, children, loading }) {
  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <div className="h-4 bg-gray-100 rounded animate-pulse w-40 mb-4" />
        <div className="h-[250px] bg-gray-50 rounded animate-pulse" />
      </div>
    )
  }
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <h3 className="text-sm font-semibold text-gray-900 mb-4">{title}</h3>
      {children}
    </div>
  )
}

function DonutLegend({ data }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 justify-center mt-3">
      {data.map((entry) => (
        <div key={entry.status} className="flex items-center gap-1.5 text-xs text-gray-600">
          <span
            className="inline-block h-2.5 w-2.5 rounded-full flex-shrink-0"
            style={{ backgroundColor: STATUS_COLORS[entry.status] || '#94a3b8' }}
          />
          <span className="capitalize">{entry.status}</span>
          <span className="text-gray-400">({entry.count})</span>
        </div>
      ))}
    </div>
  )
}

export default function DashboardPage() {
  const { user } = useAuth()
  const { data: stats, isLoading } = useDashboardStats()

  const isAdminOrAuditor = user?.role === 'admin' || user?.role === 'auditor'
  const isAdmin = user?.role === 'admin'

  const fecha = new Date().toLocaleDateString('es-CL', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).toLowerCase()
  const today = fecha.charAt(0).toUpperCase() + fecha.slice(1)

  const avgLabel = isLoading
    ? '— días'
    : stats?.avg_approval_days != null
    ? `${stats.avg_approval_days.toFixed(1)} días`
    : '— días'

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">
            Bienvenido, {user?.name?.split(' ')[0]}
          </h2>
          <p className="text-sm text-gray-500 mt-1">{today}</p>
        </div>
        <Link
          to="/requests/new"
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Nueva solicitud
        </Link>
      </div>

      {/* Metric cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Solicitudes pendientes"
          value={isLoading ? '—' : (stats?.pending_count ?? 0)}
          Icon={ClipboardList}
          color="bg-yellow-100 text-yellow-600"
          loading={isLoading}
        />
        <MetricCard
          label="Aprobadas este mes"
          value={isLoading ? '—' : (stats?.approved_this_month ?? 0)}
          Icon={CheckCircle2}
          color="bg-green-100 text-green-600"
          loading={isLoading}
        />
        <MetricCard
          label="Rechazadas"
          value={isLoading ? '—' : (stats?.rejected_count ?? 0)}
          Icon={XCircle}
          color="bg-red-100 text-red-600"
          loading={isLoading}
        />
        <MetricCard
          label="Tiempo promedio"
          value={avgLabel}
          Icon={Clock}
          color="bg-blue-100 text-blue-600"
          loading={isLoading}
        />
      </div>

      {/* Overdue banner (admin only) */}
      {isAdmin && !isLoading && stats?.overdue_count > 0 && (
        <div className="flex items-center gap-3 px-4 py-3 bg-orange-50 border border-orange-200 rounded-xl">
          <AlertTriangle className="h-5 w-5 text-orange-500 flex-shrink-0" />
          <p className="text-sm text-orange-800 flex-1">
            Tienes <strong>{stats.overdue_count}</strong> solicitud
            {stats.overdue_count !== 1 ? 'es' : ''} pendiente
            {stats.overdue_count !== 1 ? 's' : ''} hace más de 3 días
          </p>
          <Link
            to="/approvals"
            className="text-sm font-medium text-orange-700 hover:underline whitespace-nowrap"
          >
            Ver en bandeja
          </Link>
        </div>
      )}

      {/* Charts (admin/auditor only) */}
      {isAdminOrAuditor && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Donut chart — by status */}
          <ChartCard title="Solicitudes por estado" loading={isLoading}>
            {stats?.by_status?.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie
                      data={stats.by_status}
                      dataKey="count"
                      nameKey="status"
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={90}
                    >
                      {stats.by_status.map((entry) => (
                        <Cell
                          key={entry.status}
                          fill={STATUS_COLORS[entry.status] || '#94a3b8'}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value, name) => [value, name]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <DonutLegend data={stats.by_status} />
              </>
            ) : (
              <div className="h-[220px] flex items-center justify-center text-sm text-gray-400">
                Sin datos aún
              </div>
            )}
          </ChartCard>

          {/* Horizontal bar chart — by type */}
          <ChartCard title="Top tipos de solicitud" loading={isLoading}>
            {stats?.by_type?.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={stats.by_type} layout="vertical">
                  <XAxis type="number" tick={{ fontSize: 12 }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={130}
                    tick={{ fontSize: 11 }}
                  />
                  <Tooltip />
                  <Bar dataKey="count" fill="#2563eb" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[250px] flex items-center justify-center text-sm text-gray-400">
                Sin datos aún
              </div>
            )}
          </ChartCard>
        </div>
      )}

      {/* Recent requests table */}
      <div className="bg-white rounded-xl border border-gray-200">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <h3 className="text-sm font-semibold text-gray-900">Mis últimas solicitudes</h3>
        </div>

        {isLoading ? (
          <div className="divide-y divide-gray-100">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="px-5 py-3 flex items-center gap-4">
                <div className="h-4 bg-gray-100 rounded animate-pulse flex-1" />
                <div className="h-4 bg-gray-100 rounded animate-pulse w-20" />
                <div className="h-5 bg-gray-100 rounded-full animate-pulse w-20" />
                <div className="h-4 bg-gray-100 rounded animate-pulse w-24" />
              </div>
            ))}
          </div>
        ) : stats?.recent_requests?.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Título
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider hidden md:table-cell">
                    Tipo
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider hidden sm:table-cell">
                    Prioridad
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Estado
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                    Fecha
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {stats.recent_requests.map((req) => (
                  <tr key={req.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-5 py-3">
                      <Link
                        to={`/requests/${req.id}`}
                        className="font-medium text-gray-900 hover:text-blue-600 line-clamp-1"
                      >
                        {req.title}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-gray-500 hidden md:table-cell truncate max-w-[140px]">
                      {req.request_type_name}
                    </td>
                    <td className="px-5 py-3 text-gray-500 hidden sm:table-cell">
                      {PRIORITY_LABELS[req.priority] ?? req.priority}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={req.status} />
                    </td>
                    <td className="px-5 py-3 text-gray-400 text-xs hidden lg:table-cell">
                      {new Date(req.created_at).toLocaleDateString('es-CL')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <ClipboardList className="h-10 w-10 text-gray-200 mb-3" />
            <p className="text-sm text-gray-500">No hay solicitudes aún</p>
            <Link
              to="/requests/new"
              className="mt-3 text-sm text-blue-600 hover:underline font-medium"
            >
              Crear la primera solicitud
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
