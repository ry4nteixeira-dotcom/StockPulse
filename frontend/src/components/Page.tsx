import type { ReactNode } from 'react'

import { useTitle } from '../lib/useTitle'

export function Page(props: { title: string; actions?: ReactNode; children: ReactNode }) {
  useTitle(props.title)
  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="condensed min-w-0 wrap-anywhere text-4xl font-semibold">{props.title}</h1>
        {props.actions}
      </div>
      {props.children}
    </main>
  )
}
