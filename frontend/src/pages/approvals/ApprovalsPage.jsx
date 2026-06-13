import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import StatusBadge from '../../components/requests/StatusBadge'
import { useApprovalsList } from '../../hooks/useApprovals'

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

function daysWaiting(createdAt) {
  return Math.floor((Date.now() - new Date(createdAt)) / (1000 * 60 * 60 * 24))
}

function DaysWaitingBadge({ createdAt }) {
  const days = daysWaiting(createdAt)
  const cls =
    days >= 3 ? 'bg-red-100 text-red-700' :
    days >= 1 ? 'bg-yellow-100 text-yellow-700' :
    'bg-green-100 text-green-700'
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${cls}`}>
      {days === 0 ? 'Hoy' : `${days} día${days !== 1 ? 's' : ''}`}
    </span>
  )
}

function SkeletonRow() {
  return (
    <tr>
      {[...Array(6)].map((_, i) => (
        <td key={i} className="px-4 py-3">
          <div className="h-4 bg-gray-200 rounded animate-pulse" />
        </td>
      ))}
    </tr>
  )
}

export default function ApprovalsPage() {
  const [page, setPage]             = useState(1)
  const [perPage, setPerPage]       = useState(20)
  const [search, setSearch]         = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')

  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(search); setPage(1) }, 300)
    return () => clearTimeout(t)
  }, [search])

  const params = { page, per_page: perPage }
  if (debouncedSearch) params.search = debouncedSearch

  const { data, isLoading } = useApprovalsList(params)
  const requests    = data?.items ?? []
  const total       = data?.total ?? 0
  const totalPages  = Math.max(1, Math.ceil(total / perPage))
  const from        = total === 0 ? 0 : (page - 1) * perPage + 1
  const to          = Math.min(page * perPage, total)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="text-xl font-semibold text-gray-900">Bandeja de aprobación</h2>
        {total > 0 && (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
            {total} pendiente{total !== 1 ? 's' : ''}
          </span>
        )}
      </div>

      <div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por título…"
          className="w-full max-w-sm rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
        />
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                {['Título', 'Tipo', 'Solicitante', 'Prioridad', 'Fecha envío', 'Días en espera'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading
                ? [...Array(5)].map((_, i) => <SkeletonRow key={i} />)
                : requests.length === 0
                ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-16 text-center">
                      <p className="text-2xl mb-2">🎉</p>
                      <p className="text-sm text-gray-500">No tienes solicitudes pendientes de revisión</p>
                    </td>
                  </tr>
                )
                : requests.map((r) => (
                  <tr key={r.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      <Link
                        to={`/requests/${r.id}`}
                        className="font-medium text-gray-900 hover:text-blue-600 hover:underline"
                      >
                        {r.title.length > 60 ? r.title.slice(0, 60) + '…' : r.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{r.request_type?.name ?? '—'}</td>
                    <td className="px-4 py-3 text-gray-600">{r.requester?.name ?? '—'}</td>
                    <td className="px-4 py-3"><PriorityBadge priority={r.priority} /></td>
                    <td className="px-4 py-3 text-gray-500">
                      {new Date(r.created_at).toLocaleDateString('es-CL')}
                    </td>
                    <td className="px-4 py-3">
                      <DaysWaitingBadge createdAt={r.created_at} />
                    </td>
                  </tr>
                ))
              }
            </tbody>
          </table>
        </div>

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
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-3 py-1 text-xs border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-white"
            >
              Anterior
            </button>
            <span className="px-3 py-1 text-xs text-gray-600">{page} / {totalPages}</span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="px-3 py-1 text-xs border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-white"
            >
              Siguiente
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
