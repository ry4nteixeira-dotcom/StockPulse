import type { ButtonHTMLAttributes } from 'react'

export function Button(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className="rounded bg-structure px-4 py-2 font-medium text-sheet disabled:opacity-60"
      {...props}
    />
  )
}
