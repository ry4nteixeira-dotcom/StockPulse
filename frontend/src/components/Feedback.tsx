import { describeError } from '../lib/errors'
import { Button } from './Button'

export function ErrorNotice({ error }: { error: unknown }) {
  if (error === null || error === undefined) return null
  return (
    <div role="alert" className="border-l-4 border-danger pl-3 text-danger">
      {describeError(error).map((message) => (
        <p key={message}>{message}</p>
      ))}
    </div>
  )
}

/** Falha ao carregar uma lista: explica e oferece tentar de novo. */
export function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div className="space-y-3">
      <ErrorNotice error={error} />
      <Button variant="secondary" onClick={onRetry}>
        Tentar novamente
      </Button>
    </div>
  )
}

export function Loading({ children = 'Carregando…' }: { children?: string }) {
  return (
    <p role="status" className="late py-6 text-ink/75">
      {children}
    </p>
  )
}

/** Sempre no documento, para o leitor de tela anunciar quando o texto chegar. */
export function Success({ message }: { message: string }) {
  return (
    <div role="status" className="wrap-anywhere">
      {message && <p className="border-l-4 border-structure pl-3">{message}</p>}
    </div>
  )
}
