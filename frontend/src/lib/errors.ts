import { ApiError } from './http'

const FIELD_HINTS: Record<string, string> = {
  company_name: 'O nome da empresa precisa ter de 2 a 100 caracteres.',
  name: 'Seu nome precisa ter de 2 a 100 caracteres.',
  email: 'Informe um e-mail válido.',
  password: 'A senha precisa ter de 12 a 128 caracteres.',
  new_password: 'A nova senha precisa ter de 12 a 128 caracteres.',
}

export function describeError(error: unknown): string[] {
  if (!(error instanceof ApiError)) return ['Algo deu errado. Tente novamente.']
  const hints = error.fields.flatMap((field) => FIELD_HINTS[field.field] ?? [])
  return hints.length > 0 ? hints : [error.message]
}
