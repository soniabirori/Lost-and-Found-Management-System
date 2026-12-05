import { useQuery } from '@tanstack/react-query'
import { api } from '../api'

// Categories and allowed dates: downloaded ONCE per visit and reused everywhere,
// so choosing from a list never calls the backend.
export function useMeta() {
  return useQuery({
    queryKey: ['meta'],
    queryFn: () => api.get('/api/meta'),
    staleTime: Infinity,
    gcTime: Infinity
  })
}
