import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as api from '../api/files'

export function useFilesList(requestId) {
  return useQuery({
    queryKey: ['files', requestId],
    queryFn: () => api.getFiles(requestId).then((r) => r.data),
    enabled: !!requestId,
  })
}

export function useUploadFiles() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ requestId, formData }) => api.uploadFiles(requestId, formData).then((r) => r.data),
    onSuccess: (_, { requestId }) => {
      qc.invalidateQueries({ queryKey: ['files', requestId] })
      qc.invalidateQueries({ queryKey: ['requests'] })
    },
  })
}

export function useDeleteFile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ requestId, fileId }) => api.deleteFile(requestId, fileId).then((r) => r.data),
    onSuccess: (_, { requestId }) => {
      qc.invalidateQueries({ queryKey: ['files', requestId] })
      qc.invalidateQueries({ queryKey: ['requests'] })
    },
  })
}
