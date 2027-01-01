import { Button } from './Button'

export function ServerUnavailable({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <p role="alert">O servidor não respondeu. Ele pode estar iniciando.</p>
      <div className="mt-4">
        <Button onClick={onRetry}>Tentar novamente</Button>
      </div>
    </main>
  )
}
