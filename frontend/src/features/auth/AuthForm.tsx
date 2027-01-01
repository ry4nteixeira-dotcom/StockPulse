import type { FormEvent, ReactNode } from 'react'

import { Button } from '../../components/Button'
import { describeError } from './errors'

interface AuthFormProps {
  title: string
  submitLabel: string
  pendingLabel: string
  pending: boolean
  error: unknown
  onSubmit: (values: Record<string, string>) => void
  footer: ReactNode
  children: ReactNode
}

export function AuthForm(props: AuthFormProps) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const entries = [...new FormData(event.currentTarget).entries()]
    props.onSubmit(Object.fromEntries(entries.map(([key, value]) => [key, String(value)])))
  }

  return (
    <div className="min-h-screen md:grid md:grid-cols-[2fr_3fr]">
      <aside className="bg-ink px-6 py-6 text-sheet md:px-10 md:py-16">
        <p className="condensed text-3xl font-bold">StockPulse</p>
        <p className="mt-2 max-w-xs text-sheet/80">
          Entradas, saídas e ajustes com histórico de quem fez o quê.
        </p>
      </aside>
      <main className="w-full max-w-md px-6 py-10 md:px-12 md:py-16">
        <h1 className="condensed text-3xl font-semibold">{props.title}</h1>
        <form onSubmit={submit} className="mt-6 space-y-4">
          {props.children}
          {props.error != null && (
            <div role="alert" className="border-l-4 border-danger pl-3 text-danger">
              {describeError(props.error).map((message) => (
                <p key={message}>{message}</p>
              ))}
            </div>
          )}
          <Button type="submit" disabled={props.pending}>
            {props.pending ? props.pendingLabel : props.submitLabel}
          </Button>
        </form>
        <p className="mt-6">{props.footer}</p>
      </main>
    </div>
  )
}
