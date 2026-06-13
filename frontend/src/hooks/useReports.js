import { useQuery } from '@tanstack/react-query'
import { getRequestsReport, getSummaryReport } from '../api/reports'

export function useRequestsReport(params) {
  return useQuery({
    queryKey: ['reports-requests', params],
    queryFn: () => getRequestsReport(params).then((r) => r.data),
    enabled: false,
  })
}

export function useSummaryReport() {
  return useQuery({
    queryKey: ['reports-summary'],
    queryFn: () => getSummaryReport().then((r) => r.data),
  })
}
