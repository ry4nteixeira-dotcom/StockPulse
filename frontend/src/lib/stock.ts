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
