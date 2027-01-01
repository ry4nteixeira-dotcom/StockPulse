import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'

import { ME, endSession } from './session'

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
