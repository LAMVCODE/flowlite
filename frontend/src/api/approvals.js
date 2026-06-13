import apiClient from './client'

export const getApprovals = (params) => apiClient.get('/approvals', { params })
