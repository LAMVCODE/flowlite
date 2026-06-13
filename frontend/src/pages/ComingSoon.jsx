import { Clock } from 'lucide-react'

export default function ComingSoon({ title = 'Próximamente' }) {
  return (
    <div className="flex flex-col items-center justify-center h-64 text-center">
      <Clock className="h-12 w-12 text-gray-300 mb-4" />
      <h2 className="text-lg font-semibold text-gray-700">{title}</h2>
      <p className="text-sm text-gray-400 mt-1">Esta sección estará disponible próximamente.</p>
    </div>
  )
}
