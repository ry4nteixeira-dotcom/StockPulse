import { ApiError } from './http'

const FIELD_HINTS: Record<string, string> = {
  company_name: 'O nome da empresa precisa ter de 2 a 100 caracteres.',
  name: 'Confira o nome: está curto ou longo demais.',
  sku: 'O SKU precisa ter de 1 a 40 caracteres.',
  cost_price: 'Informe o custo com até duas casas decimais, como 12,50.',
  min_stock: 'O estoque mínimo precisa ser um número inteiro, de zero em diante.',
  description: 'A descrição pode ter até 500 caracteres.',
  quantity: 'A quantidade precisa ser um número inteiro maior que zero.',
  counted_quantity: 'A contagem precisa ser um número inteiro, de zero em diante.',
  reason: 'A justificativa precisa ter de 3 a 300 caracteres.',
  email: 'Informe um e-mail válido.',
  password: 'A senha precisa ter de 12 a 128 caracteres.',
  new_password: 'A nova senha precisa ter de 12 a 128 caracteres.',
}

export function describeError(error: unknown): string[] {
  if (!(error instanceof ApiError)) return ['Algo deu errado. Tente novamente.']
  const hints = error.fields.flatMap((field) => FIELD_HINTS[field.field] ?? [])
  return hints.length > 0 ? hints : [error.message]
}
