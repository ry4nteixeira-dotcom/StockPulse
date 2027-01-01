// Cloudflare Worker: serve o frontend e encaminha /api/* para a API, na mesma origem.
// Assim o cookie de sessão é próprio do site e não há CORS.

export interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> }
  /** Endereço da API, sem barra no final. */
  API_ORIGIN: string
  /** O mesmo valor de PROXY_SECRET na API. */
  PROXY_SECRET: string
}

// Quem fala em nome do cliente é o Worker, nunca o navegador.
const FORBIDDEN_FROM_CLIENT = ['x-proxy-secret', 'x-client-ip', 'x-forwarded-for']

const failure = (status: number, message: string) =>
  Response.json(
    { error: { code: 'unavailable', message } },
    { status, headers: { 'Cache-Control': 'no-store' } },
  )

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request)
    if (!env.API_ORIGIN || !env.PROXY_SECRET) {
      return failure(503, 'A publicação ainda não foi configurada.')
    }

    const proxied = new Request(new URL(url.pathname + url.search, env.API_ORIGIN), request)
    const headers = new Headers(proxied.headers)
    for (const name of FORBIDDEN_FROM_CLIENT) headers.delete(name)
    headers.set('x-proxy-secret', env.PROXY_SECRET)
    const address = request.headers.get('cf-connecting-ip')
    if (address) headers.set('x-client-ip', address)

    try {
      return await fetch(new Request(proxied, { headers, redirect: 'manual' }))
    } catch {
      return failure(502, 'O servidor não respondeu. Aguarde um instante e tente novamente.')
    }
  },
}
