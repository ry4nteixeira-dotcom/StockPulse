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
