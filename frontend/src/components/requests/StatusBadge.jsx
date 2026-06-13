const STATUS_CONFIG = {
  draft:        { label: 'Borrador',       className: 'bg-gray-100 text-gray-600' },
  pending:      { label: 'Pendiente',      className: 'bg-yellow-100 text-yellow-700' },
  approved:     { label: 'Aprobado',       className: 'bg-green-100 text-green-700' },
  rejected:     { label: 'Rechazado',      className: 'bg-red-100 text-red-700' },
  in_correction:{ label: 'En corrección',  className: 'bg-orange-100 text-orange-700' },
  closed:       { label: 'Cerrado',        className: 'bg-blue-100 text-blue-700' },
  cancelled:    { label: 'Cancelado',      className: 'bg-gray-200 text-gray-700' },
}

export default function StatusBadge({ status }) {
  const config = STATUS_CONFIG[status] ?? { label: status, className: 'bg-gray-100 text-gray-600' }
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${config.className}`}>
      {config.label}
    </span>
  )
}
