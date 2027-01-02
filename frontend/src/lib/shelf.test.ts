import { describe, expect, it } from 'vitest'

import { restockStatus, shelfOrder, totalUnits } from './shelf'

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

describe('restockStatus', () => {
  const item = (current_stock: number, min_stock: number) => ({ current_stock, min_stock })

  it('counts a sold-out product once, as part of what is below the minimum', () => {
    expect(restockStatus([item(0, 10), item(6, 20), item(40, 30)])).toEqual({
      count: 2,
      detail: '1 deles esgotado',
    })
  })

  it('agrees in number', () => {
    expect(restockStatus([item(0, 10)]).detail).toBe('Está esgotado')
    expect(restockStatus([item(0, 10), item(0, 5)]).detail).toBe('Todos esgotados')
    expect(restockStatus([item(0, 10), item(0, 5), item(1, 5)]).detail).toBe('2 deles esgotados')
    expect(restockStatus([item(3, 10)]).detail).toBe('Nenhum esgotado')
  })

  it('counts a sold-out product without a minimum as one to restock', () => {
    expect(restockStatus([item(0, 0), item(5, 0)])).toEqual({ count: 1, detail: 'Está esgotado' })
  })

  it('says everything is fine when nothing is missing', () => {
    expect(restockStatus([item(5, 5)])).toEqual({ count: 0, detail: '' })
  })
})
