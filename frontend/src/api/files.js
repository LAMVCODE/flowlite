import apiClient from './client'

export const getFiles = (requestId) =>
  apiClient.get(`/requests/${requestId}/files`)

export const uploadFiles = (requestId, formData) =>
  apiClient.post(`/requests/${requestId}/files`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })

export const downloadFile = (requestId, fileId) =>
  `${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/requests/${requestId}/files/${fileId}/download`

export const deleteFile = (requestId, fileId) =>
  apiClient.delete(`/requests/${requestId}/files/${fileId}`)
