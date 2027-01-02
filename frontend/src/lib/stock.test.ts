import { describe, expect, it } from 'vitest'

import { ruler, stepQuantity, stockState } from './stock'

describe('stockState', () => {
  it('is out of stock at zero, whatever the minimum', () => {
    expect(stockState(0, 20)).toEqual({ kind: 'out' })
    expect(stockState(0, 0)).toEqual({ kind: 'out' })
  })

  it('says how much is missing below the minimum', () => {
    expect(stockState(6, 20)).toEqual({ kind: 'low', missing: 14 })
  })

  it('is fine at the minimum and above it', () => {
    expect(stockState(20, 20)).toEqual({ kind: 'ok' })
    expect(stockState(1, 0)).toEqual({ kind: 'ok' })
  })
})

describe('ruler', () => {
  it('keeps the minimum in the middle while stock is near it', () => {
    expect(ruler(6, 20)).toEqual({ level: 15, mark: 50 })
  })

  it('stretches the scale when there is a lot of stock', () => {
    expect(ruler(240, 20)).toEqual({ level: 100, mark: 100 * (20 / 240) })
  })

  it('handles a product with no stock and no minimum', () => {
    expect(ruler(0, 0)).toEqual({ level: 0, mark: 0 })
  })
})

describe('stepQuantity', () => {
  it('adds and removes one', () => {
    expect(stepQuantity('8', 1, 1)).toBe('9')
    expect(stepQuantity('8', -1, 1)).toBe('7')
  })

  it('starts from the smallest value when nothing useful was typed', () => {
    expect(stepQuantity('', 1, 1)).toBe('1')
    expect(stepQuantity('', 1, 0)).toBe('0')
    expect(stepQuantity('2,5', -1, 1)).toBe('1')
  })

  it('stays inside the limits', () => {
    expect(stepQuantity('1', -1, 1)).toBe('1')
    expect(stepQuantity('1000000000', 1, 1)).toBe('1000000000')
  })
})
