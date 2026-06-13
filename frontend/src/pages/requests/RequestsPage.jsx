import { useEffect, useState } from 'react'
import { Eye, Plus } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import StatusBadge from '../../components/requests/StatusBadge'
import { useAuth } from '../../hooks/useAuth'
import { useRequestTypesList } from '../../hooks/useRequestTypes'
import { useRequestsList } from '../../hooks/useRequests'

const PRIORITY_CONFIG = {
  low:    { label: 'Baja',    className: 'bg-gray-100 text-gray-600' },
  medium: { label: 'Media',   className: 'bg-blue-100 text-blue-700' },
  high:   { label: 'Alta',    className: 'bg-orange-100 text-orange-700' },
  urgent: { label: 'Urgente', className: 'bg-red-100 text-red-700' },
}

function PriorityBadge({ priority }) {
  const c = PRIORITY_CONFIG[priority] ?? { label: priority, className: 'bg-gray-100 text-gray-600' }
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${c.className}`}>
      {c.label}
    </span>
  )
}

function SkeletonRow({ cols }) {
  return (
    <tr>
      {[...Array(cols)].map((_, i) => (
        <td key={i} className="px-4 py-3">
          <div className="h-4 bg-gray-200 rounded animate-pulse" />
        </td>
      ))}
    </tr>
  )
}

export default function RequestsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const isAdmin = user?.role === 'admin'
  const showRequester = ['admin', 'approver', 'auditor'].includes(user?.role)
  const showApprover = isAdmin

  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(20)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')

  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(search); setPage(1) }, 300)
    return () => clearTimeout(t)
  }, [search])

  useEffect(() => { setPage(1) }, [statusFilter, priorityFilter, typeFilter])

  const params = { page, per_page: perPage }
  if (debouncedSearch) params.search = debouncedSearch
  if (statusFilter) params.status = statusFilter
  if (priorityFilter) params.priority = priorityFilter
  if (typeFilter) params.request_type_id = typeFilter

  const { data, isLoading } = useRequestsList(params)
  const { data: types = [] } = useRequestTypesList()

  const requests = data?.items ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / perPage))
  const from = total === 0 ? 0 : (page - 1) * perPage + 1
  const to = Math.min(page * perPage, total)
  const colCount = showRequester ? (showApprover ? 9 : 8) : 7

  const pageTitle = isAdmin ? 'Todas las solicitudes' : 'Mis solicitudes'

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="text-xl font-semibold text-gray-900">{pageTitle}</h2>
        <Link
          to="/requests/new"
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" /> Nueva solicitud
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por título…"
          className="flex-1 min-w-[180px] rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 bg-white"
        >
          <option value="">Todos los estados</option>
          <option value="draft">Borrador</option>
          <option value="pending">Pendiente</option>
          <option value="approved">Aprobado</option>
          <option value="rejected">Rechazado</option>
          <option value="in_correction">En corrección</option>
          <option value="closed">Cerrado</option>
          <option value="cancelled">Cancelado</option>
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 bg-white"
        >
          <option value="">Todas las prioridades</option>
          <option value="low">Baja</option>
          <option value="medium">Media</option>
          <option value="high">Alta</option>
          <option value="urgent">Urgente</option>
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 bg-white"
        >
          <option value="">Todos los tipos</option>
          {types.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider w-10">N°</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Título</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Tipo</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Prioridad</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Estado</th>
                {showRequester && (
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Solicitante</th>
                )}
                {showApprover && (
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Aprobador</th>
                )}
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Creado</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading
                ? [...Array(5)].map((_, i) => <SkeletonRow key={i} cols={colCount} />)
                : requests.length === 0
                ? (
                  <tr>
                    <td colSpan={colCount} className="px-4 py-12 text-center">
                      <p className="text-sm text-gray-500 mb-3">No tienes solicitudes aún</p>
                      <Link to="/requests/new" className="text-sm text-blue-600 hover:underline font-medium">
                        Crear la primera solicitud
                      </Link>
                    </td>
                  </tr>
                )
                : requests.map((r, idx) => (
                  <tr key={r.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 text-gray-400 text-xs">{(page - 1) * perPage + idx + 1}</td>
                    <td className="px-4 py-3">
                      <Link to={`/requests/${r.id}`} className="font-medium text-gray-900 hover:text-blue-600 hover:underline">
                        {r.title.length > 60 ? r.title.slice(0, 60) + '…' : r.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{r.request_type?.name ?? '—'}</td>
                    <td className="px-4 py-3"><PriorityBadge priority={r.priority} /></td>
                    <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                    {showRequester && (
                      <td className="px-4 py-3 text-gray-600">{r.requester?.name ?? '—'}</td>
                    )}
                    {showApprover && (
                      <td className="px-4 py-3 text-gray-600">{r.current_approver?.name ?? <span className="text-gray-400">—</span>}</td>
                    )}
                    <td className="px-4 py-3 text-gray-500">
                      {new Date(r.created_at).toLocaleDateString('es-CL')}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => navigate(`/requests/${r.id}`)}
                        className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
                        title="Ver detalle"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              }
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 bg-gray-50">
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500">
              {total === 0 ? 'Sin resultados' : `Mostrando ${from}–${to} de ${total}`}
            </span>
            <select
              value={perPage}
              onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1) }}
              className="ml-2 rounded border border-gray-300 text-xs px-2 py-1 bg-white outline-none"
            >
              {[10, 20, 50].map((n) => <option key={n} value={n}>{n} por página</option>)}
            </select>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}
              className="px-3 py-1 text-xs border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-white">
              Anterior
            </button>
            <span className="px-3 py-1 text-xs text-gray-600">{page} / {totalPages}</span>
            <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages}
              className="px-3 py-1 text-xs border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-white">
              Siguiente
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
