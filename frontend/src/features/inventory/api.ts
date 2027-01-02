import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'

import type { components } from '../../lib/api-schema'
import { api } from '../../lib/http'
import { toQuery } from '../../lib/query'
import type { MovementType } from '../../lib/stock'

export type Movement = components['schemas']['MovementOut']
type Movements = components['schemas']['Page_MovementOut_']

export const TYPE_LABELS: Record<MovementType, string> = {
  in: 'Entrada',
  out: 'Saída',
  adjustment: 'Ajuste',
}

export interface MovementFilters {
  product_id?: string
  type?: string
  date_from?: string
  date_to?: string
  page: number
}

export const movementsQuery = (filters: MovementFilters) =>
  queryOptions({
    queryKey: ['movements', filters],
    queryFn: () => api<Movements>(`/movements${toQuery({ ...filters })}`),
  })

export const useMovements = (filters: MovementFilters) =>
  useQuery({ ...movementsQuery(filters), placeholderData: keepPreviousData })

export interface MovementRequest {
  type: MovementType
  /** Identifica o pedido, para a API não registrar duas vezes. */
  key: string
  body:
    | components['schemas']['MovementIn']
    | components['schemas']['AdjustmentIn']
}

export function useRegisterMovement() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ type, key, body }: MovementRequest) =>
      api<Movement>(`/movements/${type}`, {
        method: 'POST',
        headers: { 'Idempotency-Key': key },
        body: JSON.stringify(body),
      }),
    // Mesmo na recusa o saldo pode ter mudado: as telas são atualizadas.
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['products'] }),
        client.invalidateQueries({ queryKey: ['movements'] }),
        client.invalidateQueries({ queryKey: ['dashboard'] }),
        client.invalidateQueries({ queryKey: ['reports'] }),
      ]),
  })
}
