import { describe, expect, it } from 'vitest'

import { chartScale, recentDays } from './chart'

const day = (date: string, entries: number, exits: number) => ({ date, entries, exits })

describe('chartScale', () => {
  it('gives each direction only the room its largest bar needs, in the same unit', () => {
    const scale = chartScale([day('a', 500, 40), day('b', 25, 250)])
    expect(scale.up).toBe(500)
    expect(scale.down).toBe(250)
  })

  it('marks round values that fall inside the plot', () => {
    expect(chartScale([day('a', 500, 250)]).ticks).toEqual([400, 200, 0, -200])
  })

  it('never uses a fraction of a unit as a mark', () => {
    expect(chartScale([day('a', 2, 1)]).ticks).toEqual([2, 1, 0, -1])
  })

  it('keeps both sides visible when one of them, or both, has nothing', () => {
    expect(chartScale([day('a', 100, 0)]).down).toBeGreaterThan(0)
    const empty = chartScale([day('a', 0, 0)])
    expect(empty.up).toBeGreaterThan(0)
    expect(empty.down).toBeGreaterThan(0)
    expect(empty.ticks).toEqual([0])
  })
})

describe('recentDays', () => {
  it('keeps the last days, oldest first', () => {
    const days = [day('a', 1, 0), day('b', 2, 0), day('c', 3, 0)]
    expect(recentDays(days, 2).map((item) => item.date)).toEqual(['b', 'c'])
    expect(recentDays(days, 30)).toHaveLength(3)
  })
})
