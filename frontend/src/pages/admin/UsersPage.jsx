import { useEffect, useState } from 'react'
import { Loader2, Pencil, Plus, UserX } from 'lucide-react'
import { toast } from 'sonner'
import { useCreateUser, useDeleteUser, useUpdateUser, useUsersList } from '../../hooks/useUsers'

const ROLE_LABELS = {
  admin: 'Administrador',
  requester: 'Solicitante',
  approver: 'Aprobador',
  auditor: 'Auditor',
}
const ROLE_COLORS = {
  admin: 'bg-purple-100 text-purple-800',
  requester: 'bg-blue-100 text-blue-800',
  approver: 'bg-green-100 text-green-800',
  auditor: 'bg-gray-100 text-gray-800',
}

function getInitials(name = '') {
  return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
}
function formatDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-CL')
}

const inputCls = (error) =>
  `w-full rounded-lg border px-3 py-2 text-sm outline-none transition-colors
   ${error ? 'border-red-400 focus:ring-2 focus:ring-red-200' : 'border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'}`

function Field({ label, error, children }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  )
}

function UserModal({ open, onClose, user, onCreate, onUpdate, loading }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'requester' })
  const [errors, setErrors] = useState({})
  const isEdit = !!user

  useEffect(() => {
    if (open) {
      setErrors({})
      setForm(
        user
          ? { name: user.name, email: user.email, password: '', role: user.role }
          : { name: '', email: '', password: '', role: 'requester' },
      )
    }
  }, [open, user])

  const validate = () => {
    const e = {}
    if (!form.name.trim()) e.name = 'Requerido'
    if (!form.email.trim()) e.email = 'Requerido'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Email inválido'
    if (!isEdit && !form.password) e.password = 'Requerido'
    return e
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) { setErrors(errs); return }
    const data = { name: form.name, email: form.email, role: form.role }
    if (!isEdit || form.password) data.password = form.password
    isEdit ? onUpdate({ id: user.id, data }) : onCreate(data)
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md p-6 z-10">
        <h2 className="text-lg font-semibold text-gray-900 mb-5">
          {isEdit ? 'Editar usuario' : 'Nuevo usuario'}
        </h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Nombre completo" error={errors.name}>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={inputCls(errors.name)}
              placeholder="Juan Pérez"
            />
          </Field>
          <Field label="Email" error={errors.email}>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className={inputCls(errors.email)}
              placeholder="juan@empresa.com"
            />
          </Field>
          {!isEdit && (
            <Field label="Contraseña" error={errors.password}>
              <input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className={inputCls(errors.password)}
                placeholder="••••••••"
              />
            </Field>
          )}
          <Field label="Rol">
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className={inputCls()}
            >
              <option value="requester">Solicitante</option>
              <option value="approver">Aprobador</option>
              <option value="auditor">Auditor</option>
              <option value="admin">Administrador</option>
            </select>
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
            >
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

function DeactivateModal({ open, onClose, user, onConfirm, loading }) {
  if (!open || !user) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-xl w-full max-w-sm p-6 z-10">
        <h2 className="text-lg font-semibold text-gray-900 mb-2">Desactivar usuario</h2>
        <p className="text-sm text-gray-600 mb-6">
          ¿Estás seguro que deseas desactivar a <strong>{user.name}</strong>?
        </p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            Cancelar
          </button>
          <button
            onClick={() => onConfirm(user.id)}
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
      {[...Array(6)].map((_, i) => (
        <td key={i} className="px-4 py-3">
          <div className="h-4 bg-gray-200 rounded animate-pulse" />
        </td>
      ))}
    </tr>
  )
}

export default function UsersPage() {
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(20)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editUser, setEditUser] = useState(null)
  const [deactivateUser, setDeactivateUser] = useState(null)

  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(search); setPage(1) }, 300)
    return () => clearTimeout(t)
  }, [search])

  useEffect(() => { setPage(1) }, [roleFilter])

  const params = { page, per_page: perPage }
  if (debouncedSearch) params.search = debouncedSearch
  if (roleFilter) params.role = roleFilter

  const { data, isLoading } = useUsersList(params)
  const createUser = useCreateUser()
  const updateUser = useUpdateUser()
  const deleteUser = useDeleteUser()

  const closeModal = () => { setModalOpen(false); setEditUser(null) }

  const handleCreate = (data) => {
    createUser.mutate(data, {
      onSuccess: () => { closeModal(); toast.success('Usuario creado correctamente') },
      onError: (err) => toast.error(err.response?.data?.detail ?? 'Error al crear usuario'),
    })
  }

  const handleUpdate = ({ id, data }) => {
    updateUser.mutate({ id, data }, {
      onSuccess: () => { closeModal(); toast.success('Usuario actualizado') },
      onError: (err) => toast.error(err.response?.data?.detail ?? 'Error al actualizar'),
    })
  }

  const handleDeactivate = (id) => {
    deleteUser.mutate(id, {
      onSuccess: () => { setDeactivateUser(null); toast.success('Usuario desactivado') },
      onError: (err) => toast.error(err.response?.data?.detail ?? 'Error al desactivar'),
    })
  }

  const users = data?.items ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / perPage))
  const from = total === 0 ? 0 : (page - 1) * perPage + 1
  const to = Math.min(page * perPage, total)

  return (
    <>
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold text-gray-900">Gestión de usuarios</h2>
          <button
            onClick={() => { setEditUser(null); setModalOpen(true) }}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Nuevo usuario
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre o email…"
            className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
          />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 bg-white"
          >
            <option value="">Todos los roles</option>
            <option value="admin">Administrador</option>
            <option value="requester">Solicitante</option>
            <option value="approver">Aprobador</option>
            <option value="auditor">Auditor</option>
          </select>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Nombre
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Email
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Rol
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Estado
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Creado
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {isLoading
                  ? [...Array(5)].map((_, i) => <SkeletonRow key={i} />)
                  : users.length === 0
                  ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-sm text-gray-400">
                        No se encontraron usuarios
                      </td>
                    </tr>
                  )
                  : users.map((u) => (
                    <tr key={u.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-semibold flex-shrink-0">
                            {getInitials(u.name)}
                          </div>
                          <span className="font-medium text-gray-900">{u.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-600">{u.email}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${ROLE_COLORS[u.role] ?? 'bg-gray-100 text-gray-800'}`}>
                          {ROLE_LABELS[u.role] ?? u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${u.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                          {u.is_active ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-500">{formatDate(u.created_at)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => { setEditUser(u); setModalOpen(true) }}
                            className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Editar"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          {u.is_active && (
                            <button
                              onClick={() => setDeactivateUser(u)}
                              className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              title="Desactivar"
                            >
                              <UserX className="h-4 w-4" />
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

          {/* Pagination */}
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 bg-gray-50">
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500">
                {total === 0 ? 'Sin resultados' : `Mostrando ${from}–${to} de ${total} usuarios`}
              </span>
              <select
                value={perPage}
                onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1) }}
                className="ml-2 rounded border border-gray-300 text-xs px-2 py-1 bg-white outline-none"
              >
                {[10, 20, 50].map((n) => (
                  <option key={n} value={n}>{n} por página</option>
                ))}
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
              <span className="px-3 py-1 text-xs text-gray-600">
                {page} / {totalPages}
              </span>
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

      <UserModal
        open={modalOpen}
        onClose={closeModal}
        user={editUser}
        onCreate={handleCreate}
        onUpdate={handleUpdate}
        loading={createUser.isPending || updateUser.isPending}
      />

      <DeactivateModal
        open={!!deactivateUser}
        onClose={() => setDeactivateUser(null)}
        user={deactivateUser}
        onConfirm={handleDeactivate}
        loading={deleteUser.isPending}
      />
    </>
  )
}
