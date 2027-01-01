export interface FieldError {
  field: string
  message: string
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly requestId?: string,
    readonly fields: FieldError[] = [],
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

interface ErrorBody {
  error?: { code: string; message: string; request_id?: string; fields?: FieldError[] }
}

const UNAVAILABLE = 'O servidor não respondeu. Aguarde um instante e tente novamente.'

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body) headers.set('Content-Type', 'application/json')

  let response: Response
  try {
    response = await fetch(`/api/v1${path}`, { ...init, headers, credentials: 'same-origin' })
  } catch {
    throw new ApiError(0, 'unavailable', UNAVAILABLE)
  }

  if (response.status === 204) return undefined as T

  const body: unknown = await response.json().catch(() => null)
  if (response.ok && body !== null) return body as T

  const error = (body as ErrorBody | null)?.error
  if (!error) throw new ApiError(response.status, 'unavailable', UNAVAILABLE)
  throw new ApiError(response.status, error.code, error.message, error.request_id, error.fields)
}
