import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as api from '../api/requestTypes'

export function useRequestTypesList(params) {
  return useQuery({
    queryKey: ['request-types', params],
    queryFn: () => api.getRequestTypes(params).then((r) => r.data),
  })
}

export function useCreateRequestType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data) => api.createRequestType(data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['request-types'] }),
  })
}

export function useUpdateRequestType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }) => api.updateRequestType(id, data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['request-types'] }),
  })
}

export function useDeleteRequestType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id) => api.deleteRequestType(id).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['request-types'] }),
  })
}
