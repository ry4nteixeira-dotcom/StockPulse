import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import type { components } from '../../lib/api-schema'
import { api } from '../../lib/http'
import { toQuery } from '../../lib/query'
import { ME } from '../auth/session'

export type Account = components['schemas']['AccountOut']
export type NewUser = components['schemas']['UserCreateIn']
export type UserChanges = components['schemas']['UserUpdateIn']
type Accounts = components['schemas']['Page_AccountOut_']

export const ROLE_LABELS: Record<string, string> = { admin: 'Administrador', operator: 'Operador' }

export function useUsers(page: number) {
  return useQuery({
    queryKey: ['users', page],
    queryFn: () => api<Accounts>(`/users${toQuery({ page })}`),
  })
}

function useUsersMutation<T, R>(request: (data: T) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: request,
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['users'] }),
        // Quem altera o próprio nome ou papel vê a mudança na hora.
        client.invalidateQueries({ queryKey: ME }),
      ]),
  })
}

export const useCreateUser = () =>
  useUsersMutation((data: NewUser) =>
    api<Account>('/users', { method: 'POST', body: JSON.stringify(data) }),
  )

export const useUpdateUser = (id: string) =>
  useUsersMutation((data: UserChanges) =>
    api<Account>(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  )

export const useResetPassword = (id: string) =>
  useUsersMutation((password: string) =>
    api<void>(`/users/${id}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  )
