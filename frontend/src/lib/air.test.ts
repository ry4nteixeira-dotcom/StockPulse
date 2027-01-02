import { beforeEach, describe, expect, it, vi } from 'vitest'

import { configureAir, drainAir, pushAir, watchAir } from './air'

const gust = (x: number) => ({ x, y: 0, dx: 1, dy: 0, radius: 20, smoke: 0 })

describe('air', () => {
  beforeEach(() => {
    drainAir()
    configureAir({ calm: true, paused: false })
  })

  it('hands each gust to the smoke once and wakes it', () => {
    const wake = vi.fn()
    const stop = watchAir(wake)
    pushAir(gust(1))
    expect(wake).toHaveBeenCalledOnce()
    expect(drainAir()).toEqual([gust(1)])
    expect(drainAir()).toEqual([])
    stop()
    pushAir(gust(2))
    expect(wake).toHaveBeenCalledOnce()
  })

  it('keeps only the newest gusts when nobody is listening', () => {
    for (let x = 0; x < 100; x++) pushAir(gust(x))
    const kept = drainAir()
    expect(kept).toHaveLength(16)
    expect(kept.at(-1)!.x).toBe(99)
  })

  it('ignores gusts while paused', () => {
    configureAir({ paused: true })
    pushAir(gust(1))
    expect(drainAir()).toEqual([])
  })
})
