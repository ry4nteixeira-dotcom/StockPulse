import { describe, expect, it } from 'vitest'

import { previewStock } from './stock'

describe('previewStock', () => {
  it('adds an entry and subtracts an exit', () => {
    expect(previewStock(6, 'in', '30')).toBe(36)
    expect(previewStock(36, 'out', '30')).toBe(6)
  })

  it('takes the counted quantity as the new balance in an adjustment', () => {
    expect(previewStock(36, 'adjustment', '0')).toBe(0)
  })

  it('has no preview while the number is incomplete or invalid', () => {
    for (const typed of ['', '-1', '1.5', 'abc']) {
      expect(previewStock(6, 'in', typed)).toBeNull()
    }
    expect(previewStock(6, 'out', '0')).toBeNull()
  })

  it('shows a negative result so the screen can warn before sending', () => {
    expect(previewStock(6, 'out', '7')).toBe(-1)
  })
})
