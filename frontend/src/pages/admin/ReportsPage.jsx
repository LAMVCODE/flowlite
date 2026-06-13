import { useState } from 'react'
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Download, Loader2 } from 'lucide-react'
import { useSummaryReport } from '../../hooks/useReports'
import { useRequestTypesList } from '../../hooks/useRequestTypes'
import { getRequestsReport } from '../../api/reports'
import StatusBadge from '../../components/requests/StatusBadge'

const STATUS_OPTIONS = [
  { value: '', label: 'Todos los estados' },
  { value: 'draft', label: 'Borrador' },
  { value: 'pending', label: 'Pendiente' },
  { value: 'approved', label: 'Aprobada' },
  { value: 'rejected', label: 'Rechazada' },
  { value: 'in_correction', label: 'En corrección' },
  { value: 'closed', label: 'Cerrada' },
  { value: 'cancelled', label: 'Cancelada' },
]

function SummaryCard({ label, value, sub }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <p className="text-xs text-gray-500 uppercase tracking-wider font-semibold">{label}</p>
      <p className="text-3xl font-bold text-gray-900 mt-1">{value ?? '—'}</p>
      {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
    </div>
  )
}

function csvField(value) {
  if (value == null) return '""'
  return `"${String(value).replace(/"/g, '""')}"`
}

function convertToCSV(data) {
  const headers = [
    'ID', 'Título', 'Estado', 'Prioridad', 'Área',
    'Tipo', 'Solicitante', 'Aprobador',
    'Fecha creación', 'Fecha decisión', 'Días',
  ]
  const rows = data.map((r) => [
    r.id,
    r.title,
    r.status,
    r.priority,
    r.area || '',
    r.request_type_name,
    r.requester_name,
    r.approver_name || '',
    r.created_at,
    r.decided_at || '',
    r.days_to_decide || '',
  ])
  return [headers.map(csvField), ...rows.map((row) => row.map(csvField))]
    .map((r) => r.join(','))
    .join('\n')
}

function downloadCSV(csv, filename) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

const PAGE_SIZE = 20

export default function ReportsPage() {
  const { data: summary, isLoading: loadingSummary } = useSummaryReport()
  const { data: types = [] } = useRequestTypesList()

  const [filters, setFilters] = useState({
    date_from: '',
    date_to: '',
    status: '',
    request_type_id: '',
  })
  const [tableData, setTableData] = useState(null)
  const [loadingReport, setLoadingReport] = useState(false)
  const [page, setPage] = useState(1)

  const setFilter = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }))

  const fetchReport = async (exportCsv = false) => {
    setLoadingReport(true)
    try {
      const params = {}
      if (filters.date_from) params.date_from = filters.date_from
      if (filters.date_to) params.date_to = filters.date_to
      if (filters.status) params.status = filters.status
      if (filters.request_type_id) params.request_type_id = filters.request_type_id

      const res = await getRequestsReport(params)
      const data = res.data

      if (exportCsv) {
        const csv = convertToCSV(data)
        const ts = new Date().toISOString().slice(0, 10)
        downloadCSV(csv, `flowlite-solicitudes-${ts}.csv`)
      } else {
        setTableData(data)
        setPage(1)
      }
    } finally {
      setLoadingReport(false)
    }
  }

  const totalPages = tableData ? Math.ceil(tableData.length / PAGE_SIZE) : 0
  const pageData = tableData
    ? tableData.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
    : []

  const inputCls =
    'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200'

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900">Reportes</h2>

      {/* Summary section */}
      <section>
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Resumen ejecutivo</h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <SummaryCard
            label="Total solicitudes"
            value={loadingSummary ? '…' : summary?.total_requests}
          />
          <SummaryCard
            label="Tiempo promedio"
            value={
              loadingSummary
                ? '…'
                : summary?.avg_approval_days != null
                ? `${summary.avg_approval_days.toFixed(1)} días`
                : null
            }
          />
          <SummaryCard
            label="Más rápido"
            value={
              loadingSummary
                ? '…'
                : summary?.fastest_approval_days != null
                ? `${summary.fastest_approval_days.toFixed(1)} días`
                : null
            }
          />
          <SummaryCard
            label="Más lento"
            value={
              loadingSummary
                ? '…'
                : summary?.slowest_approval_days != null
                ? `${summary.slowest_approval_days.toFixed(1)} días`
                : null
            }
          />
        </div>

        {/* Monthly chart */}
        {!loadingSummary && summary?.by_month?.length > 0 && (
          <div className="bg-white rounded-xl border border-gray-200 p-5 mt-4">
            <h4 className="text-sm font-semibold text-gray-900 mb-4">
              Solicitudes por mes (últimos 6 meses)
            </h4>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={summary.by_month}>
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#2563eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Export section */}
      <section className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-gray-900">Exportar datos</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Desde</label>
            <input
              type="date"
              value={filters.date_from}
              onChange={setFilter('date_from')}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Hasta</label>
            <input
              type="date"
              value={filters.date_to}
              onChange={setFilter('date_to')}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Estado</label>
            <select value={filters.status} onChange={setFilter('status')} className={inputCls}>
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Tipo de solicitud
            </label>
            <select
              value={filters.request_type_id}
              onChange={setFilter('request_type_id')}
              className={inputCls}
            >
              <option value="">Todos los tipos</option>
              {types.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() => fetchReport(false)}
            disabled={loadingReport}
            className="flex items-center gap-2 px-4 py-2 text-sm border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 disabled:opacity-60"
          >
            {loadingReport && <Loader2 className="h-4 w-4 animate-spin" />}
            Ver en tabla
          </button>
          <button
            onClick={() => fetchReport(true)}
            disabled={loadingReport}
            className="flex items-center gap-2 px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60"
          >
            {loadingReport ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            Exportar CSV
          </button>
        </div>
      </section>

      {/* Results table */}
      {tableData !== null && (
        <section className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
            <h3 className="text-sm font-semibold text-gray-900">
              Resultados — {tableData.length} solicitud{tableData.length !== 1 ? 'es' : ''}
            </h3>
          </div>

          {tableData.length === 0 ? (
            <p className="text-center text-sm text-gray-500 py-12">
              No hay datos para los filtros seleccionados
            </p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 bg-gray-50">
                      {[
                        'Título', 'Estado', 'Prioridad', 'Área', 'Tipo',
                        'Solicitante', 'Aprobador', 'Fecha', 'Decisión', 'Días',
                      ].map((h) => (
                        <th
                          key={h}
                          className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {pageData.map((r) => (
                      <tr key={r.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 font-medium text-gray-900 max-w-[200px] truncate">
                          {r.title}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={r.status} />
                        </td>
                        <td className="px-4 py-3 text-gray-600 capitalize">{r.priority}</td>
                        <td className="px-4 py-3 text-gray-500">{r.area || '—'}</td>
                        <td className="px-4 py-3 text-gray-500 max-w-[140px] truncate">
                          {r.request_type_name}
                        </td>
                        <td className="px-4 py-3 text-gray-600">{r.requester_name}</td>
                        <td className="px-4 py-3 text-gray-500">{r.approver_name || '—'}</td>
                        <td className="px-4 py-3 text-gray-400 text-xs whitespace-nowrap">
                          {new Date(r.created_at).toLocaleDateString('es-CL')}
                        </td>
                        <td className="px-4 py-3 text-gray-400 text-xs whitespace-nowrap">
                          {r.decided_at
                            ? new Date(r.decided_at).toLocaleDateString('es-CL')
                            : '—'}
                        </td>
                        <td className="px-4 py-3 text-gray-500">
                          {r.days_to_decide != null ? `${r.days_to_decide}d` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-5 py-3 border-t border-gray-100">
                  <p className="text-xs text-gray-500">
                    Página {page} de {totalPages}
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page === 1}
                      className="px-3 py-1 text-xs border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-40"
                    >
                      Anterior
                    </button>
                    <button
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      disabled={page === totalPages}
                      className="px-3 py-1 text-xs border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-40"
                    >
                      Siguiente
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  )
}
