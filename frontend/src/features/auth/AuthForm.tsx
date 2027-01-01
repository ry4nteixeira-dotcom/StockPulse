import type { ReactNode } from 'react'

import { Button } from '../../components/Button'
import { ErrorNotice } from '../../components/Feedback'
import { formValues } from '../../lib/form'
import { useTitle } from '../../lib/useTitle'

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
  useTitle(props.title)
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
        <form onSubmit={(event) => props.onSubmit(formValues(event))} className="mt-6 space-y-4">
          {props.children}
          <ErrorNotice error={props.error} />
          <Button type="submit" disabled={props.pending}>
            {props.pending ? props.pendingLabel : props.submitLabel}
          </Button>
        </form>
        <div className="mt-6">{props.footer}</div>
      </main>
    </div>
  )
}
