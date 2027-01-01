import type { ReactNode } from 'react'

export function Page(props: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="condensed text-4xl font-semibold">{props.title}</h1>
        {props.actions}
      </div>
      {props.children}
    </main>
  )
}
