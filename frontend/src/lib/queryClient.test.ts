import { describe, expect, it } from 'vitest'

import { ME } from '../features/auth/session'
import { ApiError } from './http'
import { createQueryClient } from './queryClient'

async function failWith(error: ApiError) {
  const client = createQueryClient()
  client.setQueryData(ME, { user: 'ana' })
  await client
    .fetchQuery({ queryKey: ['users'], queryFn: () => Promise.reject(error), retry: false })
    .catch(() => {})
  return client.getQueryData(ME)
}

describe('createQueryClient', () => {
  it('returns to the login screen when the session has expired', async () => {
    expect(await failWith(new ApiError(401, 'not_authenticated', 'x'))).toBeNull()
  })

  it('keeps the session on any other error', async () => {
    expect(await failWith(new ApiError(403, 'forbidden', 'x'))).toEqual({ user: 'ana' })
  })
})
