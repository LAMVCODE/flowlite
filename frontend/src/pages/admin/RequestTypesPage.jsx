import { useEffect, useState } from 'react'
import { Loader2, Pencil, Plus, PowerOff } from 'lucide-react'
import { toast } from 'sonner'
import {
  useCreateRequestType,
  useDeleteRequestType,
  useRequestTypesList,
  useUpdateRequestType,
} from '../../hooks/useRequestTypes'
import { useUsersList } from '../../hooks/useUsers'

const inputCls = (error) =>
  `w-full rounded-lg border px-3 py-2 text-sm outline-none transition-colors ${
    error ? 'border-red-400 focus:ring-2 focus:ring-red-200' : 'border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
  }`

function Field({ label, error, children }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  )
}

function TypeModal({ open, onClose, type, onCreate, onUpdate, loading, approvers }) {
  const [form, setForm] = useState({ name: '', description: '', default_approver_id: '', second_approver_id: '' })
  const [errors, setErrors] = useState({})
  const isEdit = !!type

  useEffect(() => {
    if (open) {
      setErrors({})
      setForm(
        type
          ? {
              name: type.name,
              description: type.description ?? '',
              default_approver_id: type.default_approver?.id ?? '',
              second_approver_id: type.second_approver?.id ?? '',
            }
          : { name: '', description: '', default_approver_id: '', second_approver_id: '' }
      )
    }
  }, [open, type])

  const handleSubmit = (e) => {
    e.preventDefault()
    const errs = {}
    if (!form.name.trim() || form.name.trim().length < 2) errs.name = 'Mínimo 2 caracteres'
    if (
      form.default_approver_id &&
      form.second_approver_id &&
      form.default_approver_id === form.second_approver_id
    ) {
      errs.second_approver_id = 'El segundo aprobador debe ser diferente al primero'
    }
    if (Object.keys(errs).length) { setErrors(errs); return }
    const data = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      default_approver_id: form.default_approver_id || null,
      second_approver_id: form.second_approver_id || null,
    }
    isEdit ? onUpdate({ id: type.id, data }) : onCreate(data)
  }

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md p-6 z-10">
        <h2 className="text-lg font-semibold text-gray-900 mb-5">
          {isEdit ? 'Editar tipo' : 'Nuevo tipo de solicitud'}
        </h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Nombre" error={errors.name}>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={inputCls(errors.name)}
              placeholder="Ej: Compra de equipos"
            />
          </Field>
          <Field label="Descripción (opcional)">
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={inputCls(false)}
              rows={3}
              placeholder="Describe brevemente este tipo de solicitud…"
            />
          </Field>
          <Field label="Aprobador por defecto (opcional)">
            <select
              value={form.default_approver_id}
              onChange={(e) => setForm({ ...form, default_approver_id: e.target.value })}
              className={inputCls(false)}
            >
              <option value="">Sin aprobador</option>
              {approvers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.role === 'admin' ? 'Admin' : 'Aprobador'})
                </option>
              ))}
            </select>
          </Field>
          <Field label="Segundo aprobador (opcional)" error={errors.second_approver_id}>
            <select
              value={form.second_approver_id}
              onChange={(e) => setForm({ ...form, second_approver_id: e.target.value })}
              className={inputCls(errors.second_approver_id)}
            >
              <option value="">Sin segundo aprobador</option>
              {approvers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.role === 'admin' ? 'Admin' : 'Aprobador'})
                </option>
              ))}
            </select>
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60 flex items-center gap-2"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Guardar
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function DeactivateModal({ open, onClose, type, onConfirm, loading }) {
  if (!open || !type) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-xl w-full max-w-sm p-6 z-10">
        <h2 className="text-lg font-semibold text-gray-900 mb-2">Desactivar tipo</h2>
        <p className="text-sm text-gray-600 mb-6">
          ¿Deseas desactivar el tipo <strong>{type.name}</strong>?
          Si tiene solicitudes activas, la operación será rechazada.
        </p>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">
            Cancelar
          </button>
          <button
            onClick={() => onConfirm(type.id)}
            disabled={loading}
            className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-60 flex items-center gap-2"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Desactivar
          </button>
        </div>
      </div>
    </div>
  )
}

function SkeletonRow() {
  return (
    <tr>
      {[...Array(7)].map((_, i) => (
        <td key={i} className="px-4 py-3">
          <div className="h-4 bg-gray-200 rounded animate-pulse" />
        </td>
      ))}
    </tr>
  )
}

export default function RequestTypesPage() {
  const [modalOpen, setModalOpen]         = useState(false)
  const [editType, setEditType]           = useState(null)
  const [deactivateType, setDeactivateType] = useState(null)

  const { data: types = [], isLoading } = useRequestTypesList({ include_inactive: true })
  const { data: usersData }             = useUsersList({ per_page: 100 })
  const approvers = (usersData?.items ?? []).filter((u) => ['approver', 'admin'].includes(u.role) && u.is_active)

  const create = useCreateRequestType()
  const update = useUpdateRequestType()
  const del    = useDeleteRequestType()

  const closeModal = () => { setModalOpen(false); setEditType(null) }

  const handleCreate = (data) =>
    create.mutate(data, {
      onSuccess: () => { closeModal(); toast.success('Tipo creado correctamente') },
      onError:   (err) => toast.error(err.response?.data?.detail ?? 'Error al crear'),
    })

  const handleUpdate = ({ id, data }) =>
    update.mutate({ id, data }, {
      onSuccess: () => { closeModal(); toast.success('Tipo actualizado') },
      onError:   (err) => toast.error(err.response?.data?.detail ?? 'Error al actualizar'),
    })

  const handleDeactivate = (id) =>
    del.mutate(id, {
      onSuccess: () => { setDeactivateType(null); toast.success('Tipo desactivado') },
      onError:   (err) => toast.error(err.response?.data?.detail ?? 'Error al desactivar'),
    })

  return (
    <>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold text-gray-900">Tipos de solicitud</h2>
          <button
            onClick={() => { setEditType(null); setModalOpen(true) }}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> Nuevo tipo
          </button>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                {['Nombre', 'Descripción', 'Aprobador', '2° Aprobador', 'Estado', 'Creado', 'Acciones'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading
                ? [...Array(4)].map((_, i) => <SkeletonRow key={i} />)
                : types.length === 0
                ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-sm text-gray-400">
                      No hay tipos de solicitud creados aún
                    </td>
                  </tr>
                )
                : types.map((rt) => (
                  <tr key={rt.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-gray-900">{rt.name}</td>
                    <td className="px-4 py-3 text-gray-500 max-w-xs">
                      <span title={rt.description ?? ''}>
                        {rt.description ? (rt.description.length > 50 ? rt.description.slice(0, 50) + '…' : rt.description) : '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {rt.default_approver ? rt.default_approver.name : <span className="text-gray-400 italic">Sin asignar</span>}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {rt.second_approver ? rt.second_approver.name : <span className="text-gray-400">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${rt.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                        {rt.is_active ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-500">
                      {new Date(rt.created_at).toLocaleDateString('es-CL')}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => { setEditType(rt); setModalOpen(true) }}
                          className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        {rt.is_active && (
                          <button
                            onClick={() => setDeactivateType(rt)}
                            className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                          >
                            <PowerOff className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              }
            </tbody>
          </table>
        </div>
      </div>

      <TypeModal
        open={modalOpen}
        onClose={closeModal}
        type={editType}
        onCreate={handleCreate}
        onUpdate={handleUpdate}
        loading={create.isPending || update.isPending}
        approvers={approvers}
      />
      <DeactivateModal
        open={!!deactivateType}
        onClose={() => setDeactivateType(null)}
        type={deactivateType}
        onConfirm={handleDeactivate}
        loading={del.isPending}
      />
    </>
  )
}
