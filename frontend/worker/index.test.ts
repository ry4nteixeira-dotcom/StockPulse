import { afterEach, describe, expect, it, vi } from 'vitest'

import worker from './index'

const env = {
  API_ORIGIN: 'https://api.example.test',
  PROXY_SECRET: 'shared-secret',
  ASSETS: { fetch: async () => new Response('arquivo estático') },
}

function upstream(response: Response = new Response('{}')) {
  const spy = vi.fn(async (_request: Request) => response)
  vi.stubGlobal('fetch', spy)
  return spy
}

afterEach(() => vi.unstubAllGlobals())

describe('proxy da API', () => {
  it('forwards the call with the secret and the real client address', async () => {
    const spy = upstream()

    await worker.fetch(
      new Request('https://app.example.test/api/v1/products?search=a%20b', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: '__Host-session=abc',
          origin: 'https://app.example.test',
          'cf-connecting-ip': '203.0.113.7',
        },
        body: '{"sku":"A"}',
      }),
      env,
    )

    const sent = spy.mock.calls[0]![0]
    expect(sent.url).toBe('https://api.example.test/api/v1/products?search=a%20b')
    expect(sent.method).toBe('POST')
    expect(await sent.text()).toBe('{"sku":"A"}')
    expect(sent.headers.get('cookie')).toBe('__Host-session=abc')
    expect(sent.headers.get('origin')).toBe('https://app.example.test')
    expect(sent.headers.get('x-proxy-secret')).toBe('shared-secret')
    expect(sent.headers.get('x-client-ip')).toBe('203.0.113.7')
    expect(sent.redirect).toBe('manual')
  })

  it('never trusts those headers when they come from the browser', async () => {
    const spy = upstream()

    await worker.fetch(
      new Request('https://app.example.test/api/v1/health', {
        headers: {
          'x-proxy-secret': 'forged',
          'x-client-ip': '10.0.0.1',
          'x-forwarded-for': '10.0.0.2',
        },
      }),
      env,
    )

    const sent = spy.mock.calls[0]![0]
    expect(sent.headers.get('x-proxy-secret')).toBe('shared-secret')
    expect(sent.headers.get('x-client-ip')).toBeNull()
    expect(sent.headers.get('x-forwarded-for')).toBeNull()
  })

  it('returns the API response untouched, cookie included', async () => {
    upstream(new Response('{"ok":true}', { status: 201, headers: { 'set-cookie': 'a=1' } }))

    const response = await worker.fetch(new Request('https://app.example.test/api/v1/x'), env)

    expect(response.status).toBe(201)
    expect(response.headers.get('set-cookie')).toBe('a=1')
    expect(await response.text()).toBe('{"ok":true}')
  })

  it('answers in the API error format when the server does not respond', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new Error('connect failed: internal detail')
    })

    const response = await worker.fetch(new Request('https://app.example.test/api/v1/x'), env)

    expect(response.status).toBe(502)
    const body = await response.text()
    expect(JSON.parse(body).error.code).toBe('unavailable')
    expect(body).not.toContain('internal detail')
  })

  it.each([{ API_ORIGIN: '' }, { PROXY_SECRET: '' }])(
    'sends nothing while it is not configured (%o)',
    async (missing) => {
      const spy = upstream()

      const response = await worker.fetch(new Request('https://app.example.test/api/v1/x'), {
        ...env,
        ...missing,
      })

      expect(response.status).toBe(503)
      expect(spy).not.toHaveBeenCalled()
    },
  )

  it('serves everything else from the built files', async () => {
    const spy = upstream()

    const response = await worker.fetch(new Request('https://app.example.test/produtos'), env)

    expect(await response.text()).toBe('arquivo estático')
    expect(spy).not.toHaveBeenCalled()
  })
})
