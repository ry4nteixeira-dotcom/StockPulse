import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'

import { ME, type Me, endSession, startSession } from './session'

describe('endSession', () => {
  it('tells the screen that is watching the session that it ended', () => {
    const client = new QueryClient()
    client.setQueryData(ME, { user: 'ana' })
    const screen = new QueryObserver(client, { queryKey: ME, enabled: false })
    const unsubscribe = screen.subscribe(() => {})

    endSession(client)

    expect(screen.getCurrentResult().data).toBeNull()
    unsubscribe()
  })

  it('drops every other cached answer from the old session', () => {
    const client = new QueryClient()
    client.setQueryData(['products'], ['secret'])

    endSession(client)

    expect(client.getQueryData(['products'])).toBeUndefined()
  })
})

describe('startSession', () => {
  it('is not undone by an older answer that arrives late', async () => {
    const client = new QueryClient()
    let answer = (_: Me | null) => {}
    const first = client
      .fetchQuery({
        queryKey: ME,
        queryFn: () => new Promise<Me | null>((resolve) => (answer = resolve)),
        retry: false,
      })
      .catch(() => {})
    const me = { user: { id: '1' } } as Me

    await startSession(client, me)
    answer(null)
    await first

    expect(client.getQueryData(ME)).toEqual(me)
  })
})
