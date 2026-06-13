import apiClient from './client'

export const getRequests = (params) => apiClient.get('/requests', { params })
export const getRequest = (id) => apiClient.get(`/requests/${id}`)
export const createRequest = (data) => apiClient.post('/requests', data)
export const updateRequest = (id, data) => apiClient.put(`/requests/${id}`, data)
export const submitRequest = (id) => apiClient.post(`/requests/${id}/submit`)
export const cancelRequest = (id) => apiClient.post(`/requests/${id}/cancel`)
export const approveRequest = (id, data) => apiClient.post(`/requests/${id}/approve`, data)
export const rejectRequest = (id, data) => apiClient.post(`/requests/${id}/reject`, data)
export const requestCorrection = (id, data) => apiClient.post(`/requests/${id}/request-correction`, data)
export const closeRequest = (id) => apiClient.post(`/requests/${id}/close`)
