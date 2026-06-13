import apiClient from './client'

export const getRequestTypes = (params) => apiClient.get('/request-types', { params })
export const createRequestType = (data) => apiClient.post('/request-types', data)
export const updateRequestType = (id, data) => apiClient.put(`/request-types/${id}`, data)
export const deleteRequestType = (id) => apiClient.delete(`/request-types/${id}`)
