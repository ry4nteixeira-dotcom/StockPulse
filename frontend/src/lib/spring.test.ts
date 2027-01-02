import { expect, test } from 'vitest'

import { springStep, type Spring } from './spring'

const run = (spring: Spring, target: number, seconds: number, dt: number, damping = 0.75) => {
  let highest = spring.value
  for (let time = 0; time < seconds; time += dt) {
    springStep(spring, target, dt, { response: 0.5, damping })
    highest = Math.max(highest, spring.value)
  }
  return highest
}

test('a spring overshoots a little and settles exactly on the target', () => {
  const spring = { value: 0, velocity: 0 }
  const highest = run(spring, 100, 4, 1 / 60)
  expect(highest).toBeGreaterThan(100)
  expect(highest).toBeLessThan(115)
  expect(spring).toEqual({ value: 100, velocity: 0 })
})

test('a critically damped spring does not pass the target', () => {
  expect(run({ value: 0, velocity: 0 }, 100, 4, 1 / 60, 1)).toBeLessThanOrEqual(100)
})

test('a slow frame does not blow the spring up', () => {
  const spring = { value: 0, velocity: 0 }
  run(spring, 100, 6, 0.4)
  expect(Math.abs(spring.value - 100)).toBeLessThan(1)
})

test('changing the target keeps the velocity', () => {
  const spring = { value: 0, velocity: 0 }
  run(spring, 100, 0.1, 1 / 60)
  const before = spring.velocity
  springStep(spring, 0, 1 / 1000, { response: 0.5, damping: 0.75 })
  expect(spring.velocity).toBeGreaterThan(before * 0.8)
})
