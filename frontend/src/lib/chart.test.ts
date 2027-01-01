import { describe, expect, it } from 'vitest'

import { chartScale } from './chart'

describe('chartScale', () => {
  it('uses the largest bar of either direction, so both are comparable', () => {
    expect(
      chartScale([
        { date: 'a', entries: 10, exits: 40 },
        { date: 'b', entries: 25, exits: 0 },
      ]),
    ).toBe(40)
  })

  it('never divides by zero', () => {
    expect(chartScale([{ date: 'a', entries: 0, exits: 0 }])).toBe(1)
  })
})
