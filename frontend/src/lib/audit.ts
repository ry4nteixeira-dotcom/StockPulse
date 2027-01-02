import { dayOf } from './date'
import { formatMoney } from './money'

const ACTIONS: Record<string, string> = {
  'company.registered': 'Cadastrou a empresa',
  'auth.login_succeeded': 'Entrou',
  'auth.login_failed': 'Errou a senha ao entrar',
  'auth.logout': 'Saiu',
  'auth.password_changed': 'Trocou a própria senha',
  'user.created': 'Criou um usuário',
  'user.updated': 'Renomeou um usuário',
  'user.role_changed': 'Mudou o papel de um usuário',
  'user.deactivated': 'Desativou um usuário',
  'user.activated': 'Reativou um usuário',
  'user.password_reset': 'Redefiniu a senha de um usuário',
  'category.created': 'Criou uma categoria',
  'category.updated': 'Renomeou uma categoria',
  'category.deleted': 'Excluiu uma categoria',
  'product.created': 'Cadastrou um produto',
  'product.updated': 'Alterou um produto',
  'product.deactivated': 'Desativou um produto',
  'product.activated': 'Reativou um produto',
  'stock.in': 'Registrou uma entrada',
  'stock.out': 'Registrou uma saída',
  'stock.adjusted': 'Ajustou o estoque',
}

export const ACTION_OPTIONS = Object.entries(ACTIONS)

export const actionLabel = (action: string) => ACTIONS[action] ?? action

const FIELDS: Record<string, string> = {
  name: 'nome',
  email: 'e-mail',
  role: 'papel',
  is_active: 'situação',
  sku: 'SKU',
  description: 'descrição',
  cost_price: 'custo',
  min_stock: 'estoque mínimo',
  reason: 'justificativa',
}

type Values = Record<string, unknown>

function show(field: string, value: unknown): string {
  if (field === 'role') return value === 'admin' ? 'Administrador' : 'Operador'
  if (field === 'is_active') return value ? 'ativo' : 'desativado'
  if (field === 'cost_price') return formatMoney(String(value))
  return value === '' || value === null ? '(vazio)' : String(value)
}

/** O que mudou, em frases curtas. Identificadores internos não aparecem. */
export function describeChanges(before: Values | null, after: Values | null): string[] {
  const current = after ?? before ?? {}
  const lines: string[] = []
  if ('stock_after' in current) {
    lines.push(`saldo: ${String(current.stock_before)} → ${String(current.stock_after)}`)
  }
  if (before && after && 'category_id' in current) lines.push('categoria alterada')
  for (const [field, value] of Object.entries(current)) {
    const label = FIELDS[field]
    if (!label) continue
    const old = before && after ? `${show(field, before[field])} → ` : ''
    lines.push(`${label}: ${old}${show(field, value)}`)
  }
  return lines
}

interface Entry {
  created_at: string
  action: string
  actor_name?: string | null
}

/**
 * Separa por dia e junta acessos repetidos em sequência da mesma pessoa. Nada se perde: cada
 * grupo guarda todos os registros. Só os de acesso se juntam, porque não têm detalhes.
 */
export function groupByDay<T extends Entry>(logs: T[]): { day: string; entries: T[][] }[] {
  const days: { day: string; entries: T[][] }[] = []
  for (const log of logs) {
    const day = dayOf(log.created_at)
    if (days.at(-1)?.day !== day) days.push({ day, entries: [] })
    const { entries } = days.at(-1)!
    const last = entries.at(-1)?.[0]
    const repeated =
      log.action.startsWith('auth.') &&
      last?.action === log.action &&
      last.actor_name === log.actor_name
    if (repeated) entries.at(-1)!.push(log)
    else entries.push([log])
  }
  return days
}
