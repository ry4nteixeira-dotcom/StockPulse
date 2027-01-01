import { afterEach, describe, expect, it, vi } from 'vitest'

import { ApiError, api } from './http'

function respond(status: number, body: string): void {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(body || null, { status })))
}

afterEach(() => vi.unstubAllGlobals())

describe('api', () => {
  it('returns the parsed body on success', async () => {
    respond(200, '{"status":"ok"}')
    await expect(api('/health')).resolves.toEqual({ status: 'ok' })
  })

  it('returns undefined for 204', async () => {
    respond(204, '')
    await expect(api('/auth/logout', { method: 'POST' })).resolves.toBeUndefined()
  })

  it('turns the API error format into ApiError', async () => {
    respond(409, '{"error":{"code":"insufficient_stock","message":"Saldo insuficiente.","request_id":"abc"}}')
    await expect(api('/movements/out')).rejects.toMatchObject({
      status: 409,
      code: 'insufficient_stock',
      message: 'Saldo insuficiente.',
      requestId: 'abc',
    })
  })

  it('reports the server as unavailable when the body is not from the API', async () => {
    respond(502, '<html>Bad gateway</html>')
    await expect(api('/health')).rejects.toMatchObject({ status: 502, code: 'unavailable' })
  })

  it('reports the server as unavailable when the network fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('failed to fetch')))
    const error = await api('/health').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 0, code: 'unavailable' })
  })
})
