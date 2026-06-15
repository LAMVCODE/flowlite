import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  Ban,
  CheckCircle2,
  CircleDot,
  Loader2,
  Send,
  XCircle,
} from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { useRequest, useSubmitRequest, useCancelRequest, useApproveRequest, useRejectRequest, useRequestCorrection, useCloseRequest } from '../../hooks/useRequests'
import StatusBadge from '../../components/requests/StatusBadge'
import FileAttachments from '../../components/requests/FileAttachments'

const PRIORITY_CONFIG = {
  low:    { label: 'Baja',    className: 'bg-gray-100 text-gray-600' },
  medium: { label: 'Media',   className: 'bg-blue-100 text-blue-700' },
  high:   { label: 'Alta',    className: 'bg-orange-100 text-orange-700' },
  urgent: { label: 'Urgente', className: 'bg-red-100 text-red-700' },
}

const STEP_STATUS_CONFIG = {
  pending:              { label: 'Pendiente',            className: 'bg-yellow-100 text-yellow-700' },
  waiting:              { label: 'En espera',            className: 'bg-gray-100 text-gray-600' },
  approved:             { label: 'Aprobado',             className: 'bg-green-100 text-green-700' },
  rejected:             { label: 'Rechazado',            className: 'bg-red-100 text-red-700' },
  correction_requested: { label: 'Corrección solicitada', className: 'bg-orange-100 text-orange-700' },
  cancelled:            { label: 'Cancelado',            className: 'bg-gray-200 text-gray-700' },
}

const ACTION_CONFIG = {
  created:              { label: 'creó la solicitud',     Icon: CircleDot,    color: 'text-gray-500',   bg: 'bg-gray-100' },
  submitted:            { label: 'envió a aprobación',   Icon: Send,          color: 'text-blue-500',   bg: 'bg-blue-100' },
  approved:             { label: 'aprobó la solicitud',  Icon: CheckCircle2,  color: 'text-green-500',  bg: 'bg-green-100' },
  approved_step1:       { label: 'aprobó el primer paso — pendiente segunda aprobación', Icon: CheckCircle2, color: 'text-green-500', bg: 'bg-green-100' },
  rejected:             { label: 'rechazó la solicitud', Icon: XCircle,       color: 'text-red-500',    bg: 'bg-red-100' },
  correction_requested: { label: 'solicitó corrección',  Icon: AlertCircle,   color: 'text-orange-500', bg: 'bg-orange-100' },
  cancelled:            { label: 'canceló la solicitud', Icon: Ban,           color: 'text-gray-400',   bg: 'bg-gray-100' },
  closed:               { label: 'cerró la solicitud',   Icon: Archive,       color: 'text-blue-400',   bg: 'bg-blue-50' },
  file_uploaded:        { label: 'adjuntó un archivo',   Icon: Archive,       color: 'text-indigo-500', bg: 'bg-indigo-50' },
  file_deleted:         { label: 'eliminó un archivo',   Icon: Ban,           color: 'text-gray-400',   bg: 'bg-gray-100' },
}

function initials(name = '') {
  return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
}

function formatDate(str) {
  if (!str) return '—'
  return new Date(str).toLocaleDateString('es-CL')
}

function formatDateTime(str) {
  if (!str) return '—'
  return new Date(str).toLocaleString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function InfoRow({ label, value }) {
  return (
    <div className="flex gap-4">
      <dt className="w-36 flex-shrink-0 text-sm text-gray-500">{label}</dt>
      <dd className="text-sm text-gray-900 min-w-0 break-words">{value ?? '—'}</dd>
    </div>
  )
}

function Avatar({ name, size = 'md' }) {
  const sz = size === 'sm' ? 'h-7 w-7 text-xs' : 'h-9 w-9 text-sm'
  return (
    <div className={`${sz} rounded-full bg-blue-100 text-blue-700 font-semibold flex items-center justify-center flex-shrink-0`}>
      {initials(name)}
    </div>
  )
}

function TimelineEntry({ entry, isLast }) {
  const cfg = ACTION_CONFIG[entry.action] ?? { label: entry.action, Icon: CircleDot, color: 'text-gray-500', bg: 'bg-gray-100' }
  const { Icon, label, color, bg } = cfg
  return (
    <div className="flex gap-3">
      <div className="flex flex-col items-center">
        <div className={`h-8 w-8 rounded-full ${bg} flex items-center justify-center flex-shrink-0`}>
          <Icon className={`h-4 w-4 ${color}`} />
        </div>
        {!isLast && <div className="w-px flex-1 bg-gray-200 mt-1 mb-1" />}
      </div>
      <div className={`min-w-0 ${isLast ? '' : 'pb-4'}`}>
        <p className="text-sm text-gray-900">
          <strong>{entry.actor?.name ?? 'Sistema'}</strong> {label}
        </p>
        {entry.detail && (
          <p className="text-sm text-gray-500 mt-0.5 italic">"{entry.detail}"</p>
        )}
        <p className="text-xs text-gray-400 mt-1">{formatDateTime(entry.occurred_at)}</p>
      </div>
    </div>
  )
}

function CommentModal({ open, onClose, title, label, required, minLength = 10, confirmLabel, confirmClass, onConfirm, loading }) {
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) { setComment(''); setError('') }
  }, [open])

  const handleConfirm = () => {
    if (required && comment.trim().length < minLength) {
      setError(`Mínimo ${minLength} caracteres`)
      return
    }
    onConfirm(comment.trim() || undefined)
  }

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md p-6 z-10">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">{title}</h2>
        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
            <textarea
              value={comment}
              onChange={(e) => { setComment(e.target.value); setError('') }}
              rows={4}
              className={`w-full rounded-lg border px-3 py-2 text-sm outline-none transition-colors resize-none ${
                error ? 'border-red-400 focus:ring-2 focus:ring-red-200' : 'border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
              }`}
              placeholder={required ? `Mínimo ${minLength} caracteres…` : 'Opcional…'}
            />
            {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-5">
          <button onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">
            Cancelar
          </button>
          <button
            onClick={handleConfirm}
            disabled={loading}
            className={`px-4 py-2 text-sm text-white rounded-lg disabled:opacity-60 flex items-center gap-2 ${confirmClass}`}
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

function ConfirmModal({ open, onClose, title, description, confirmLabel, confirmClass, onConfirm, loading }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-xl w-full max-w-sm p-6 z-10">
        <h2 className="text-lg font-semibold text-gray-900 mb-2">{title}</h2>
        <p className="text-sm text-gray-600 mb-6">{description}</p>
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">
            Volver
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={`px-4 py-2 text-sm text-white rounded-lg disabled:opacity-60 flex items-center gap-2 ${confirmClass}`}
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

function SkeletonCard() {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-3 animate-pulse">
      {[...Array(4)].map((_, i) => (
        <div key={i} className="h-4 bg-gray-200 rounded" style={{ width: `${60 + i * 10}%` }} />
      ))}
    </div>
  )
}

export default function RequestDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()

  const { data: request, isLoading, isError } = useRequest(id)

  const [approveOpen, setApproveOpen]       = useState(false)
  const [rejectOpen, setRejectOpen]         = useState(false)
  const [correctionOpen, setCorrectionOpen] = useState(false)
  const [cancelOpen, setCancelOpen]         = useState(false)
  const [closeOpen, setCloseOpen]           = useState(false)

  const submitMut     = useSubmitRequest()
  const cancelMut     = useCancelRequest()
  const approveMut    = useApproveRequest()
  const rejectMut     = useRejectRequest()
  const correctionMut = useRequestCorrection()
  const closeMut      = useCloseRequest()

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 bg-gray-200 rounded animate-pulse" />
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4"><SkeletonCard /><SkeletonCard /></div>
          <div className="space-y-4"><SkeletonCard /><SkeletonCard /></div>
        </div>
      </div>
    )
  }

  if (isError || !request) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500 mb-4">Solicitud no encontrada o sin acceso.</p>
        <Link to="/requests" className="text-blue-600 hover:underline text-sm">← Volver a solicitudes</Link>
      </div>
    )
  }

  const isOwner   = request.requester?.id === user?.id
  const isAdmin   = user?.role === 'admin'
  const myPendingStep = request.approval_steps?.find(
    (s) => s.approver?.id === user?.id && s.status === 'pending'
  )
  const canApproveReject = request.status === 'pending' && !!myPendingStep

  const canSubmit  = (request.status === 'draft' || request.status === 'in_correction') && (isOwner || isAdmin)
  const canCancel  = ['draft', 'pending'].includes(request.status) && (isOwner || isAdmin)
  const canClose   = (isAdmin || (user?.role === 'requester' && isOwner)) && request.status === 'approved'

  const handleSubmit = () => {
    submitMut.mutate(id, {
      onSuccess: () => toast.success('Solicitud enviada a aprobación'),
      onError:   (err) => toast.error(err.response?.data?.detail ?? 'Error al enviar'),
    })
  }

  const handleCancel = () => {
    cancelMut.mutate(id, {
      onSuccess: () => { setCancelOpen(false); toast.success('Solicitud cancelada') },
      onError:   (err) => toast.error(err.response?.data?.detail ?? 'Error al cancelar'),
    })
  }

  const handleApprove = (comment) => {
    approveMut.mutate({ id, data: { comment } }, {
      onSuccess: () => { setApproveOpen(false); toast.success('Solicitud aprobada') },
      onError:   (err) => toast.error(err.response?.data?.detail ?? 'Error al aprobar'),
    })
  }

  const handleReject = (comment) => {
    rejectMut.mutate({ id, data: { comment } }, {
      onSuccess: () => { setRejectOpen(false); toast.success('Solicitud rechazada') },
      onError:   (err) => toast.error(err.response?.data?.detail ?? 'Error al rechazar'),
    })
  }

  const handleCorrection = (comment) => {
    correctionMut.mutate({ id, data: { comment } }, {
      onSuccess: () => { setCorrectionOpen(false); toast.success('Corrección solicitada') },
      onError:   (err) => toast.error(err.response?.data?.detail ?? 'Error al solicitar corrección'),
    })
  }

  const handleClose = () => {
    closeMut.mutate(id, {
      onSuccess: () => { setCloseOpen(false); toast.success('Solicitud cerrada') },
      onError:   (err) => toast.error(err.response?.data?.detail ?? 'Error al cerrar'),
    })
  }

  const priorityCfg = PRIORITY_CONFIG[request.priority] ?? { label: request.priority, className: 'bg-gray-100 text-gray-600' }

  return (
    <>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-start gap-3 min-w-0">
            <Link
              to="/requests"
              className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg mt-0.5 flex-shrink-0"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-bold text-gray-900 break-words">{request.title}</h2>
                <StatusBadge status={request.status} />
              </div>
              <p className="text-sm text-gray-500 mt-1">
                {request.request_type?.name}
                {' · '}
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${priorityCfg.className}`}>
                  {priorityCfg.label}
                </span>
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
            {canSubmit && (
              <div className="flex flex-col items-center gap-1">
                <button
                  onClick={handleSubmit}
                  disabled={submitMut.isPending}
                  className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60"
                >
                  {submitMut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  {request.status === 'in_correction' ? 'Enviar corrección' : 'Enviar a aprobación'}
                </button>
                {request.status === 'draft' && (
                  <p className="text-xs text-gray-400 text-center">Puedes adjuntar archivos antes de enviar.</p>
                )}
              </div>
            )}
            {canApproveReject && (
              <>
                <button
                  onClick={() => setApproveOpen(true)}
                  className="px-4 py-2 text-sm font-medium bg-green-600 text-white rounded-lg hover:bg-green-700"
                >
                  Aprobar
                </button>
                <button
                  onClick={() => setCorrectionOpen(true)}
                  className="px-4 py-2 text-sm font-medium bg-orange-500 text-white rounded-lg hover:bg-orange-600"
                >
                  Solicitar corrección
                </button>
                <button
                  onClick={() => setRejectOpen(true)}
                  className="px-4 py-2 text-sm font-medium bg-red-600 text-white rounded-lg hover:bg-red-700"
                >
                  Rechazar
                </button>
              </>
            )}
            {canClose && (
              <button
                onClick={() => setCloseOpen(true)}
                className="px-4 py-2 text-sm font-medium border border-blue-300 text-blue-700 rounded-lg hover:bg-blue-50"
              >
                Cerrar solicitud
              </button>
            )}
            {canCancel && (
              <button
                onClick={() => setCancelOpen(true)}
                className="px-4 py-2 text-sm font-medium border border-red-300 text-red-600 rounded-lg hover:bg-red-50"
              >
                Cancelar solicitud
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="grid lg:grid-cols-3 gap-5">
          {/* Left column */}
          <div className="lg:col-span-2 space-y-5">
            {/* Info card */}
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h3 className="font-semibold text-gray-900 mb-4">Información de la solicitud</h3>
              <dl className="space-y-3">
                <InfoRow label="Tipo" value={request.request_type?.name} />
                {request.description && <InfoRow label="Descripción" value={request.description} />}
                {request.area && <InfoRow label="Área" value={request.area} />}
                {request.required_date && <InfoRow label="Fecha requerida" value={formatDate(request.required_date)} />}
                <InfoRow label="Creado" value={formatDateTime(request.created_at)} />
                <InfoRow label="Actualizado" value={formatDateTime(request.updated_at)} />
              </dl>
            </div>

            {/* File attachments */}
            <FileAttachments
              requestId={request.id}
              requestStatus={request.status}
              requesterId={request.requester?.id}
            />

            {/* Timeline */}
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h3 className="font-semibold text-gray-900 mb-5">Historial</h3>
              {!request.audit_log?.length ? (
                <p className="text-sm text-gray-400">Sin actividad registrada.</p>
              ) : (
                <div>
                  {request.audit_log.map((entry, idx) => (
                    <TimelineEntry
                      key={entry.id}
                      entry={entry}
                      isLast={idx === request.audit_log.length - 1}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right column */}
          <div className="space-y-4">
            {/* Requester */}
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h3 className="font-semibold text-gray-900 mb-3 text-sm uppercase tracking-wide">Solicitante</h3>
              <div className="flex items-center gap-3">
                <Avatar name={request.requester?.name} />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{request.requester?.name}</p>
                  <p className="text-xs text-gray-500 truncate">{request.requester?.email}</p>
                </div>
              </div>
            </div>

            {/* Approval */}
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h3 className="font-semibold text-gray-900 mb-3 text-sm uppercase tracking-wide">Aprobación</h3>
              {!request.approval_steps?.length ? (
                <p className="text-sm text-gray-400 italic">Sin aprobador asignado</p>
              ) : (
                <div className="space-y-4">
                  {[...request.approval_steps]
                    .sort((a, b) => a.step_order - b.step_order)
                    .map((step) => {
                      const sc = STEP_STATUS_CONFIG[step.status] ?? { label: step.status, className: 'bg-gray-100 text-gray-600' }
                      return (
                        <div key={step.id} className="space-y-2">
                          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">
                            Paso {step.step_order}
                          </p>
                          <div className="flex items-center gap-2.5">
                            <Avatar name={step.approver?.name} size="sm" />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-gray-900 truncate">{step.approver?.name}</p>
                              <p className="text-xs text-gray-500 truncate">{step.approver?.email}</p>
                            </div>
                            <span className={`flex-shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${sc.className}`}>
                              {sc.label}
                            </span>
                          </div>
                          {step.comment && (
                            <p className="text-xs text-gray-500 italic ml-9">"{step.comment}"</p>
                          )}
                          {step.decided_at && (
                            <p className="text-xs text-gray-400 ml-9">{formatDateTime(step.decided_at)}</p>
                          )}
                        </div>
                      )
                    })
                  }
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      <CommentModal
        open={approveOpen}
        onClose={() => setApproveOpen(false)}
        title="Aprobar solicitud"
        label="Comentario (opcional)"
        required={false}
        confirmLabel="Aprobar"
        confirmClass="bg-green-600 hover:bg-green-700"
        onConfirm={handleApprove}
        loading={approveMut.isPending}
      />
      <CommentModal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Rechazar solicitud"
        label="Motivo del rechazo (requerido)"
        required
        minLength={10}
        confirmLabel="Rechazar"
        confirmClass="bg-red-600 hover:bg-red-700"
        onConfirm={handleReject}
        loading={rejectMut.isPending}
      />
      <CommentModal
        open={correctionOpen}
        onClose={() => setCorrectionOpen(false)}
        title="Solicitar corrección"
        label="Indica qué debe corregirse (requerido)"
        required
        minLength={10}
        confirmLabel="Solicitar corrección"
        confirmClass="bg-orange-500 hover:bg-orange-600"
        onConfirm={handleCorrection}
        loading={correctionMut.isPending}
      />
      <ConfirmModal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="¿Cancelar esta solicitud?"
        description="Esta acción no se puede deshacer."
        confirmLabel="Confirmar cancelación"
        confirmClass="bg-red-600 hover:bg-red-700"
        onConfirm={handleCancel}
        loading={cancelMut.isPending}
      />
      <ConfirmModal
        open={closeOpen}
        onClose={() => setCloseOpen(false)}
        title="¿Cerrar esta solicitud?"
        description="La solicitud pasará a estado Cerrado."
        confirmLabel="Cerrar"
        confirmClass="bg-blue-600 hover:bg-blue-700"
        onConfirm={handleClose}
        loading={closeMut.isPending}
      />
    </>
  )
}
