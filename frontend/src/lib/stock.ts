export type StockState = { kind: 'out' } | { kind: 'low'; missing: number } | { kind: 'ok' }

export function stockState(current: number, minimum: number): StockState {
  if (current === 0) return { kind: 'out' }
  if (current < minimum) return { kind: 'low', missing: minimum - current }
  return { kind: 'ok' }
}

/** Posições, em %, do nível atual e do mínimo na régua de saldo. */
export function ruler(current: number, minimum: number) {
  const scale = Math.max(current, minimum * 2, 1)
  return { level: 100 * (current / scale), mark: 100 * (minimum / scale) }
}

export type MovementType = 'in' | 'out' | 'adjustment'

/** Saldo que a movimentação deixaria, ou null enquanto o número não serve. */
export function previewStock(current: number, type: MovementType, typed: string): number | null {
  if (!/^\d+$/.test(typed)) return null
  const value = Number(typed)
  if (type === 'adjustment') return value
  if (value === 0) return null
  return type === 'in' ? current + value : current - value
}

export const MAX_QUANTITY = 1_000_000_000

/** Um a mais ou a menos do que está digitado, dentro dos limites. */
export function stepQuantity(typed: string, delta: 1 | -1, min: number): string {
  if (!/^\d+$/.test(typed)) return String(min)
  return String(Math.min(MAX_QUANTITY, Math.max(min, Number(typed) + delta)))
}
