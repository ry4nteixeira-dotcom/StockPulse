import { describe, expect, it } from 'vitest'

import { shelfOrder, totalUnits } from './shelf'

const p = (name: string, current_stock: number, min_stock: number) => ({
  name,
  current_stock,
  min_stock,
})

describe('shelfOrder', () => {
  it('puts the most critical products first, relative to their minimum', () => {
    const items = [p('ok', 38, 30), p('half', 100, 200), p('out', 0, 10), p('none', 5, 0)]
    expect(shelfOrder(items).map((item) => item.name)).toEqual(['out', 'half', 'ok', 'none'])
  })

  it('sums the units in stock', () => {
    expect(totalUnits([p('a', 3, 1), p('b', 4, 1)])).toBe(7)
  })
})
