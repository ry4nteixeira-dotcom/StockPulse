import { keepPreviousData, useQuery } from '@tanstack/react-query'

import type { components } from '../../lib/api-schema'
import { api } from '../../lib/http'
import { toQuery } from '../../lib/query'

export type Dashboard = components['schemas']['DashboardOut']
type LowStock = components['schemas']['Page_ProductOut_']
type Summary = components['schemas']['SummaryOut']

export const useDashboard = () =>
  useQuery({ queryKey: ['dashboard'], queryFn: () => api<Dashboard>('/dashboard') })

export const useLowStock = (page: number, pageSize = 20) =>
  useQuery({
    queryKey: ['reports', 'low-stock', page, pageSize],
    queryFn: () => api<LowStock>(`/reports/low-stock${toQuery({ page, page_size: pageSize })}`),
    placeholderData: keepPreviousData,
  })

export interface SummaryFilters {
  date_from: string
  date_to: string
  product_id: string
  page: number
}

export const useSummary = (filters: SummaryFilters) =>
  useQuery({
    queryKey: ['reports', 'summary', filters],
    queryFn: () => api<Summary>(`/reports/movement-summary${toQuery({ ...filters })}`),
    placeholderData: keepPreviousData,
  })
