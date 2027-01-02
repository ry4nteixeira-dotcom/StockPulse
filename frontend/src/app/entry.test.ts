import { describe, expect, it } from 'vitest'

import { opensWithoutSession } from './entry'

describe('opensWithoutSession', () => {
  it('shows the public pages to a visitor before the server answers', () => {
    for (const path of ['/', '/entrar', '/cadastro']) {
      expect(opensWithoutSession(path, false)).toBe(true)
    }
  })

  it('waits for the session when this browser had one', () => {
    expect(opensWithoutSession('/', true)).toBe(false)
  })

  it('waits on a private address, to keep the link', () => {
    expect(opensWithoutSession('/produtos/1', false)).toBe(false)
  })
})
