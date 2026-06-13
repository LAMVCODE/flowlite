import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as api from '../api/requests'

export function useRequestsList(params) {
  return useQuery({
    queryKey: ['requests', params],
    queryFn: () => api.getRequests(params).then((r) => r.data),
  })
}

export function useRequest(id) {
  return useQuery({
    queryKey: ['requests', id],
    queryFn: () => api.getRequest(id).then((r) => r.data),
    enabled: !!id,
  })
}

export function useCreateRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data) => api.createRequest(data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['requests'] }),
  })
}

export function useUpdateRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }) => api.updateRequest(id, data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['requests'] }),
  })
}

export function useSubmitRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id) => api.submitRequest(id).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['requests'] }),
  })
}

export function useCancelRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id) => api.cancelRequest(id).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['requests'] }),
  })
}

export function useApproveRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }) => api.approveRequest(id, data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['requests'] }),
  })
}

export function useRejectRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }) => api.rejectRequest(id, data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['requests'] }),
  })
}

export function useRequestCorrection() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }) => api.requestCorrection(id, data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['requests'] }),
  })
}

export function useCloseRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id) => api.closeRequest(id).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['requests'] }),
  })
}
