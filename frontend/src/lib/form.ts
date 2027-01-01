import type { FormEvent } from 'react'

/** Campos de um formulário pelo atributo `name`, sem controlar cada um no estado. */
export function formValues(event: FormEvent<HTMLFormElement>): Record<string, string> {
  event.preventDefault()
  const entries = [...new FormData(event.currentTarget).entries()]
  return Object.fromEntries(entries.map(([key, value]) => [key, String(value)]))
}
