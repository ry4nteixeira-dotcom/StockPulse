import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { Button } from '../../components/Button'
import { ErrorNotice } from '../../components/Feedback'
import { formValues } from '../../lib/form'
import { useTitle } from '../../lib/useTitle'
import { RestockStack } from '../landing/RestockStack'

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
    <div className="mx-auto min-h-dvh max-w-6xl md:grid md:grid-cols-[minmax(0,28rem)_minmax(0,26rem)] md:items-center md:justify-center md:gap-8 md:px-8 lg:gap-20">
      <aside className="px-6 py-6 md:px-0 md:py-12">
        <Link className="condensed inline-block py-1 text-3xl font-bold" to="/">
          StockPulse
        </Link>
        <p className="mt-2 max-w-xs text-ink/75">
          Entradas, saídas e ajustes com histórico de quem fez o quê.
        </p>
        <div className="mt-14 hidden md:block">
          <RestockStack />
        </div>
      </aside>
      <main className="panel mx-4 mb-6 h-fit p-6 md:mx-0 md:my-12 md:p-8">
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
