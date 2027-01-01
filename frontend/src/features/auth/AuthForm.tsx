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
    <div className="min-h-screen md:grid md:grid-cols-[2fr_3fr]">
      <aside className="px-6 py-6 md:px-10 md:py-16">
        <Link className="condensed inline-block py-1 text-3xl font-bold" to="/">
          StockPulse
        </Link>
        <p className="mt-2 max-w-xs text-ink/75">
          Entradas, saídas e ajustes com histórico de quem fez o quê.
        </p>
        <div className="mt-10 hidden md:block">
          <RestockStack />
        </div>
      </aside>
      <main className="panel mx-4 mb-6 h-fit w-auto max-w-md p-6 md:mx-8 md:my-16 md:w-full md:p-8">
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
