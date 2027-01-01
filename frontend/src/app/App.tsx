import { useCallback, useEffect, useState } from 'react'

import { api } from '../lib/http'

type Status = 'checking' | 'online' | 'offline'

const MESSAGES: Record<Status, string> = {
  checking: 'Conectando ao servidor…',
  online: 'Servidor disponível.',
  offline: 'O servidor não respondeu. Ele pode estar iniciando.',
}

export function App() {
  const [status, setStatus] = useState<Status>('checking')

  const check = useCallback(() => {
    setStatus('checking')
    api('/health').then(
      () => setStatus('online'),
      () => setStatus('offline'),
    )
  }, [])

  useEffect(check, [check])

  return (
    <div className="min-h-screen">
      <header className="bg-ink px-6 py-4 text-sheet">
        <p className="condensed text-2xl font-bold">StockPulse</p>
      </header>
      <main className="mx-auto max-w-3xl px-6 py-12">
        <h1 className="condensed text-4xl font-semibold">Controle de estoque</h1>
        <p className="mt-2">Entradas, saídas e ajustes com histórico de quem fez o quê.</p>
        <p role="status" className="mt-8 border-t border-ink/15 pt-4">
          {MESSAGES[status]}
        </p>
        {status === 'offline' && (
          <button
            type="button"
            onClick={check}
            className="mt-3 rounded bg-structure px-4 py-2 font-medium text-sheet"
          >
            Tentar novamente
          </button>
        )}
      </main>
    </div>
  )
}
