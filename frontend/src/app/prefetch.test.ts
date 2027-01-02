import { QueryClient } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { prefetchScreen, WARM_SCREENS } from './prefetch'

function setup() {
  const fetched = vi.fn(async (url: string) =>
    Response.json({ items: [], total: 0, page: 1, page_size: 20, url }),
  )
  vi.stubGlobal('fetch', fetched)
  return { client: new QueryClient(), urls: () => fetched.mock.calls.map(([url]) => url) }
}

afterEach(() => vi.unstubAllGlobals())

describe('prefetchScreen', () => {
  it('asks for what each screen shows when it opens', async () => {
    const { client, urls } = setup()
    await prefetchScreen(client, '/produtos')
    expect(urls()).toEqual(['/api/v1/products?status=active&page=1', '/api/v1/categories?page=1'])
  })

  it('does not repeat a request that was just answered', async () => {
    const { client, urls } = setup()
    for (const path of WARM_SCREENS) await prefetchScreen(client, path)
    const first = urls().length
    for (const path of WARM_SCREENS) await prefetchScreen(client, path)
    expect(first).toBeGreaterThan(4)
    expect(urls()).toHaveLength(first)
  })

  it('does nothing for a screen without data of its own', async () => {
    const { client, urls } = setup()
    await prefetchScreen(client, '/conta')
    expect(urls()).toEqual([])
  })
})
