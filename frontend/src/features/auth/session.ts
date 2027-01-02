import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'

import type { components } from '../../lib/api-schema'
import { ApiError, api } from '../../lib/http'

export type Me = components['schemas']['MeOut']
export type Login = components['schemas']['LoginIn']
export type Registration = components['schemas']['RegisterIn']

export const ME = ['me'] as const

/** `data` é null quando não há sessão; erro só quando o servidor não responde. */
export function useSession() {
  return useQuery({
    queryKey: ME,
    queryFn: () =>
      api<Me>('/auth/me').catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 401) return null
        throw error
      }),
    staleTime: 60_000,
    retry: false,
  })
}

export async function startSession(client: QueryClient, me: Me) {
  // A página pública abre antes da resposta sobre a sessão: se ela chegar depois, não vale mais.
  await client.cancelQueries({ queryKey: ME })
  client.setQueryData(ME, me)
}

function useStartSession<T>(path: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (data: T) => api<Me>(path, { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: (me) => startSession(client, me),
  })
}

export const useLogin = () => useStartSession<Login>('/auth/login')
export const useRegister = () => useStartSession<Registration>('/auth/register')

export function endSession(client: QueryClient) {
  // Nada da sessão anterior pode ficar em cache. A consulta da própria sessão é
  // mantida (e zerada) porque a tela está observando: removê-la não a avisaria.
  client.setQueryData(ME, null)
  client.removeQueries({ predicate: (query) => query.queryKey[0] !== ME[0] })
}

export function useLogout() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => api<void>('/auth/logout', { method: 'POST' }),
    onSuccess: () => endSession(client),
  })
}
