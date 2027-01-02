import type { ReactNode } from 'react'

import { useTitle } from '../lib/useTitle'

export function Page(props: { title: string; actions?: ReactNode; children: ReactNode }) {
  useTitle(props.title)
  return (
    <main className="page-in mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="condensed min-w-0 wrap-anywhere text-4xl font-semibold sm:text-5xl">{props.title}</h1>
        {props.actions}
      </div>
      {props.children}
    </main>
  )
}
