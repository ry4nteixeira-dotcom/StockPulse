import { describe, expect, it } from 'vitest'

import { createPace } from './pace'

const feed = (pace: ReturnType<typeof createPace>, seconds: number, frames: number) => {
  let changes = 0
  for (let index = 0; index < frames; index++) if (pace.tick(seconds)) changes++
  return changes
}

describe('createPace', () => {
  it('keeps full quality while frames arrive on time', () => {
    const pace = createPace()
    expect(feed(pace, 1 / 60, 600)).toBe(0)
    expect(pace.quality).toBe(1)
  })

  it('drops within half a second when frames are late', () => {
    const pace = createPace()
    expect(feed(pace, 1 / 30, 15)).toBe(1)
    expect(pace.quality).toBeLessThan(1)
  })

  it('drops further on a very slow machine', () => {
    const late = createPace()
    const verySlow = createPace()
    feed(late, 1 / 35, 12)
    feed(verySlow, 1 / 12, 12)
    expect(verySlow.quality).toBeLessThan(late.quality)
  })

  it('never goes below the floor, and then stops changing', () => {
    const pace = createPace(0.5)
    feed(pace, 1 / 10, 200)
    expect(pace.quality).toBe(0.5)
    expect(feed(pace, 1 / 10, 200)).toBe(0)
  })

  it('ignores one long gap, like a tab that was in the background', () => {
    const pace = createPace()
    feed(pace, 1 / 60, 20)
    pace.tick(8)
    expect(feed(pace, 1 / 60, 60)).toBe(0)
  })
})
