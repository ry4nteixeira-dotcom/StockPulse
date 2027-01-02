import { stockState } from './stock'

interface Stocked {
  current_stock: number
  min_stock: number
}

const coverage = (item: Stocked) =>
  item.min_stock > 0 ? item.current_stock / item.min_stock : Number.POSITIVE_INFINITY

/** Os mais críticos primeiro: quanto do mínimo cada produto ainda cobre. */
export const shelfOrder = <T extends Stocked>(items: T[]): T[] =>
  [...items].sort((a, b) => coverage(a) - coverage(b))

export const totalUnits = (items: Stocked[]) =>
  items.reduce((sum, item) => sum + item.current_stock, 0)

/** O que precisa de reposição. O esgotado faz parte da conta, não é um número à parte. */
export function restockStatus(items: Stocked[]): { count: number; detail: string } {
  const missing = items.filter((item) => stockState(item.current_stock, item.min_stock).kind !== 'ok')
  const out = missing.filter((item) => item.current_stock === 0).length
  const count = missing.length
  if (count === 0) return { count, detail: '' }
  if (out === 0) return { count, detail: 'Nenhum esgotado' }
  if (out === count) return { count, detail: count === 1 ? 'Está esgotado' : 'Todos esgotados' }
  return { count, detail: `${out} deles ${out === 1 ? 'esgotado' : 'esgotados'}` }
}
