import { useState } from 'react'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useCreateRequest } from '../../hooks/useRequests'
import { useRequestTypesList } from '../../hooks/useRequestTypes'

const inputCls = (error) =>
  `w-full rounded-lg border px-3 py-2 text-sm outline-none transition-colors ${
    error ? 'border-red-400 focus:ring-2 focus:ring-red-200' : 'border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
  }`

function Field({ label, required, error, hint, children }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-gray-400">{hint}</p>}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  )
}

const INIT = {
  request_type_id: '',
  title: '',
  description: '',
  priority: 'medium',
  area: '',
  required_date: '',
}

export default function NewRequestPage() {
  const navigate = useNavigate()
  const [form, setForm] = useState(INIT)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const { data: types = [], isLoading: loadingTypes } = useRequestTypesList()
  const createRequest = useCreateRequest()

  const validate = () => {
    const e = {}
    if (!form.request_type_id) e.request_type_id = 'Selecciona un tipo'
    if (!form.title.trim() || form.title.trim().length < 3) e.title = 'Mínimo 3 caracteres'
    if (form.title.length > 500) e.title = 'Máximo 500 caracteres'
    return e
  }

  const handleCreate = () => {
    const errs = validate()
    if (Object.keys(errs).length) { setErrors(errs); return }
    setErrors({})
    setSaving(true)

    const payload = {
      request_type_id: form.request_type_id,
      title: form.title.trim(),
      description: form.description.trim() || null,
      priority: form.priority,
      area: form.area.trim() || null,
      required_date: form.required_date || null,
    }

    createRequest.mutate(payload, {
      onSuccess: (created) => {
        toast.success('Solicitud creada correctamente')
        navigate(`/requests/${created.id}`)
      },
      onError: (err) => {
        toast.error(err.response?.data?.detail ?? 'Error al crear la solicitud')
        setSaving(false)
      },
    })
  }

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link to="/requests" className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h2 className="text-xl font-semibold text-gray-900">Nueva solicitud</h2>
      </div>

      {/* Form card */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-5">
        {/* Tipo de solicitud */}
        <Field label="Tipo de solicitud" required error={errors.request_type_id}>
          {loadingTypes ? (
            <div className="h-10 bg-gray-100 rounded-lg animate-pulse" />
          ) : types.length === 0 ? (
            <p className="text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              No hay tipos de solicitud disponibles. Contacta al administrador.
            </p>
          ) : (
            <select
              value={form.request_type_id}
              onChange={set('request_type_id')}
              className={inputCls(errors.request_type_id)}
            >
              <option value="">Selecciona un tipo…</option>
              {types.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          )}
        </Field>

        {/* Título */}
        <Field
          label="Título"
          required
          error={errors.title}
          hint={`${form.title.length}/500 caracteres`}
        >
          <input
            type="text"
            value={form.title}
            onChange={set('title')}
            className={inputCls(errors.title)}
            placeholder="Ej: Compra de notebooks para área TI"
          />
        </Field>

        {/* Descripción */}
        <Field label="Descripción">
          <textarea
            value={form.description}
            onChange={set('description')}
            rows={4}
            className={inputCls(false)}
            placeholder="Describe el detalle de tu solicitud…"
          />
        </Field>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Prioridad */}
          <Field label="Prioridad" required>
            <select value={form.priority} onChange={set('priority')} className={inputCls(false)}>
              <option value="low">Baja</option>
              <option value="medium">Media</option>
              <option value="high">Alta</option>
              <option value="urgent">Urgente</option>
            </select>
          </Field>

          {/* Fecha requerida */}
          <Field label="Fecha requerida">
            <input
              type="date"
              value={form.required_date}
              onChange={set('required_date')}
              className={inputCls(false)}
            />
          </Field>
        </div>

        {/* Área */}
        <Field label="Área solicitante">
          <input
            type="text"
            value={form.area}
            onChange={set('area')}
            className={inputCls(false)}
            placeholder="Ej: Tecnología, Finanzas, RRHH…"
          />
        </Field>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <Link to="/requests" className="px-4 py-2 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50">
          Cancelar
        </Link>
        <button
          onClick={handleCreate}
          disabled={saving || types.length === 0}
          className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60 flex items-center gap-2"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          Crear
        </button>
      </div>
    </div>
  )
}
