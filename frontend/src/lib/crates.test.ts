import { expect, test } from 'vitest'

import { chartCrates, stackCrates } from './crates'

const days = [
  { date: '2026-12-30', entries: 10, exits: 0 },
  { date: '2026-12-31', entries: 5, exits: 20 },
]

test('chart crates measure the value from the zero line', () => {
  const crates = chartCrates(days, { up: 20, down: 20 }, 200, 400)
  expect(crates.map((crate) => crate.id)).toEqual([
    '2026-12-30 in',
    '2026-12-31 in',
    '2026-12-31 out',
  ])
  // 400 px para 40 unidades: 10 px cada, com o zero em 200.
  expect(crates.map(({ bottom, height }) => [bottom, height])).toEqual([
    [200, 100],
    [200, 50],
    [0, 200],
  ])
  expect(crates[1]!.column).toBe(1)
})

test('a tiny value is still visible', () => {
  const [crate] = chartCrates(
    [{ date: 'a', entries: 1, exits: 0 }],
    { up: 5000, down: 0 },
    100,
    300,
  )
  expect(crate!.height).toBe(3)
})

test('a stack adds up to the exact level, with a partial crate on top', () => {
  const stack = stackCrates('p', { left: 10, width: 50, bottom: 30 }, 60, 24)
  expect(stack.map((crate) => crate.height)).toEqual([24, 24, 12])
  expect(stack.map((crate) => crate.bottom)).toEqual([30, 54, 78])
})

test('a sliver joins the crate below and an empty bin has none', () => {
  expect(
    stackCrates('p', { left: 0, width: 50, bottom: 0 }, 50, 24).map((crate) => crate.height),
  ).toEqual([24, 26])
  expect(stackCrates('p', { left: 0, width: 50, bottom: 0 }, 0, 24)).toEqual([])
})
