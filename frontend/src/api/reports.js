import apiClient from './client'

export const getRequestsReport = (params) => apiClient.get('/reports/requests', { params })
export const getSummaryReport = () => apiClient.get('/reports/summary')
