import { useQuery } from '@tanstack/react-query'
import * as api from '../api/approvals'

export function useApprovalsList(params) {
  return useQuery({
    queryKey: ['approvals', params],
    queryFn: () => api.getApprovals(params).then((r) => r.data),
  })
}
