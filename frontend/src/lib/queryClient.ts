import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'

import { endSession } from '../features/auth/session'
import { ApiError } from './http'

export function createQueryClient(): QueryClient {
  // Se a sessão expirar no meio do uso, qualquer chamada leva de volta ao login.
  const onError = (error: unknown) => {
    if (error instanceof ApiError && error.code === 'not_authenticated') endSession(client)
  }
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        // Erro de regra ou permissão não melhora tentando de novo.
        retry: (failures, error) =>
          failures < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
      },
    },
  })
  return client
}
