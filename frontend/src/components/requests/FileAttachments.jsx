import { useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  Archive,
  Download,
  Eye,
  File,
  FileImage,
  FileSpreadsheet,
  FileText,
  Loader2,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { useDeleteFile, useFilesList, useUploadFiles } from '../../hooks/useFiles'

const MIME_CONFIG = {
  'application/pdf':  { Icon: FileText, color: 'text-red-500', bg: 'bg-red-50' },
  'application/msword': { Icon: FileText, color: 'text-blue-500', bg: 'bg-blue-50' },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': { Icon: FileText, color: 'text-blue-500', bg: 'bg-blue-50' },
  'application/vnd.ms-excel': { Icon: FileSpreadsheet, color: 'text-green-500', bg: 'bg-green-50' },
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': { Icon: FileSpreadsheet, color: 'text-green-500', bg: 'bg-green-50' },
  'image/jpeg': { Icon: FileImage, color: 'text-purple-500', bg: 'bg-purple-50' },
  'image/png':  { Icon: FileImage, color: 'text-purple-500', bg: 'bg-purple-50' },
  'image/gif':  { Icon: FileImage, color: 'text-purple-500', bg: 'bg-purple-50' },
  'application/zip': { Icon: Archive, color: 'text-yellow-500', bg: 'bg-yellow-50' },
}

const PREVIEWABLE_MIME_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/gif'])

function getMimeConfig(mimeType) {
  return MIME_CONFIG[mimeType] ?? { Icon: File, color: 'text-gray-500', bg: 'bg-gray-50' }
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function PreviewModal({ file, onClose }) {
  if (!file) return null
  const isImage = file.mime_type.startsWith('image/')
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-4xl flex flex-col z-10 max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200 flex-shrink-0">
          <p className="text-sm font-medium text-gray-900 truncate pr-4">{file.original_filename}</p>
          <div className="flex items-center gap-2 flex-shrink-0">
            <a
              href={file.download_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              <Download className="h-3.5 w-3.5" />
              Descargar
            </a>
            <button
              onClick={onClose}
              className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        {/* Preview body */}
        <div className="flex-1 overflow-auto bg-gray-100 flex items-center justify-center" style={{ minHeight: '60vh', maxHeight: '70vh' }}>
          {isImage ? (
            <img
              src={file.preview_url}
              alt={file.original_filename}
              className="max-w-full max-h-full object-contain"
            />
          ) : (
            <iframe
              src={file.preview_url}
              title={file.original_filename}
              className="w-full h-full border-0"
              style={{ minHeight: '70vh' }}
            />
          )}
        </div>
      </div>
    </div>
  )
}

export default function FileAttachments({ requestId, requestStatus, requesterId }) {
  const { user } = useAuth()
  const fileInputRef = useRef(null)
  const [isDragging, setIsDragging]   = useState(false)
  const [pendingFiles, setPendingFiles] = useState([])
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [previewFile, setPreviewFile]   = useState(null)

  const { data, isLoading }  = useFilesList(requestId)
  const uploadMut            = useUploadFiles()
  const deleteMut            = useDeleteFile()

  const files    = data?.items ?? []
  const isOwner  = requesterId === user?.id
  const isAdmin  = user?.role === 'admin'
  const isApproverOrAdmin = ['approver', 'admin'].includes(user?.role)

  const canAttach = (isOwner || isAdmin || isApproverOrAdmin) &&
    !['closed', 'cancelled'].includes(requestStatus)

  const canDelete = (isOwner || isAdmin) &&
    !['closed', 'approved', 'cancelled'].includes(requestStatus)

  const addFiles = (newFiles) => {
    setPendingFiles((prev) => [...prev, ...newFiles].slice(0, MAX_PENDING))
  }

  const MAX_PENDING = 10

  const handleDragOver  = (e) => { e.preventDefault(); setIsDragging(true) }
  const handleDragLeave = () => setIsDragging(false)
  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragging(false)
    addFiles(Array.from(e.dataTransfer.files))
  }
  const handleInputChange = (e) => {
    addFiles(Array.from(e.target.files))
    e.target.value = ''
  }

  const removePending = (idx) =>
    setPendingFiles((prev) => prev.filter((_, i) => i !== idx))

  const handleUpload = () => {
    if (!pendingFiles.length) return
    const formData = new FormData()
    pendingFiles.forEach((f) => formData.append('files', f))
    uploadMut.mutate({ requestId, formData }, {
      onSuccess: () => {
        toast.success(`${pendingFiles.length} archivo(s) subido(s) correctamente`)
        setPendingFiles([])
      },
      onError: (err) => toast.error(err.response?.data?.detail ?? 'Error al subir archivos'),
    })
  }

  const handleDelete = () => {
    if (!deleteTarget) return
    deleteMut.mutate({ requestId, fileId: deleteTarget.id }, {
      onSuccess: () => { setDeleteTarget(null); toast.success('Archivo eliminado') },
      onError:   (err) => toast.error(err.response?.data?.detail ?? 'Error al eliminar'),
    })
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <h3 className="font-semibold text-gray-900 mb-4">Archivos adjuntos</h3>

      {/* File list */}
      {isLoading ? (
        <div className="space-y-2 mb-4">
          {[1, 2].map((i) => <div key={i} className="h-12 bg-gray-100 rounded-lg animate-pulse" />)}
        </div>
      ) : files.length === 0 ? (
        <p className="text-sm text-gray-400 italic mb-4">No hay archivos adjuntos</p>
      ) : (
        <ul className="space-y-2 mb-4">
          {files.map((file) => {
            const { Icon, color, bg } = getMimeConfig(file.mime_type)
            const canPreview = PREVIEWABLE_MIME_TYPES.has(file.mime_type)
            return (
              <li
                key={file.id}
                className="flex items-center gap-3 p-3 rounded-lg border border-gray-100 hover:bg-gray-50 transition-colors"
              >
                <div className={`h-9 w-9 rounded-lg ${bg} flex items-center justify-center flex-shrink-0`}>
                  <Icon className={`h-5 w-5 ${color}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{file.original_filename}</p>
                  <p className="text-xs text-gray-500">
                    {formatBytes(file.file_size)}
                    {' · '}
                    {new Date(file.uploaded_at).toLocaleDateString('es-CL')}
                    {' · '}
                    {file.uploaded_by?.name}
                  </p>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  {canPreview && (
                    <button
                      onClick={() => setPreviewFile(file)}
                      className="p-1.5 text-gray-500 hover:text-purple-600 hover:bg-purple-50 rounded-lg"
                      title="Ver"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                  )}
                  <a
                    href={file.download_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
                    title="Descargar"
                  >
                    <Download className="h-4 w-4" />
                  </a>
                  {canDelete && (
                    <button
                      onClick={() => setDeleteTarget(file)}
                      className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                      title="Eliminar"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {/* Upload zone */}
      {canAttach && (
        <div>
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors select-none ${
              isDragging
                ? 'border-blue-400 bg-blue-50'
                : 'border-gray-300 hover:border-blue-400 hover:bg-gray-50'
            }`}
          >
            <Upload className="h-7 w-7 text-gray-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-gray-700">
              Arrastra archivos aquí o haz clic para seleccionar
            </p>
            <p className="text-xs text-gray-400 mt-1">
              PDF, Word, Excel, imágenes, ZIP — máximo 10MB por archivo
            </p>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={handleInputChange}
            accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.gif,.zip"
          />

          {pendingFiles.length > 0 && (
            <div className="mt-3 space-y-1.5">
              {pendingFiles.map((f, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 bg-gray-50 rounded-lg px-3 py-2 text-sm"
                >
                  <span className="flex-1 truncate text-gray-700">{f.name}</span>
                  <span className="text-xs text-gray-400 flex-shrink-0">{formatBytes(f.size)}</span>
                  <button
                    onClick={() => removePending(idx)}
                    className="text-gray-400 hover:text-red-500 flex-shrink-0"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <button
                onClick={handleUpload}
                disabled={uploadMut.isPending}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-60 mt-2"
              >
                {uploadMut.isPending
                  ? <Loader2 className="h-4 w-4 animate-spin" />
                  : <Upload className="h-4 w-4" />
                }
                {uploadMut.isPending
                  ? 'Subiendo…'
                  : `Subir ${pendingFiles.length} archivo${pendingFiles.length !== 1 ? 's' : ''}`
                }
              </button>
            </div>
          )}
        </div>
      )}

      {/* Preview modal */}
      <PreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />

      {/* Delete confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setDeleteTarget(null)} />
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-sm p-6 z-10">
            <h2 className="text-lg font-semibold text-gray-900 mb-2">¿Eliminar archivo?</h2>
            <p className="text-sm text-gray-600 mb-6">
              Se eliminará <strong>{deleteTarget.original_filename}</strong>. Esta acción no se puede deshacer.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Cancelar
              </button>
              <button
                onClick={handleDelete}
                disabled={deleteMut.isPending}
                className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-60 flex items-center gap-2"
              >
                {deleteMut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
