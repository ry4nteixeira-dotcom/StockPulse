import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { demoCrates, MovementDemo } from './MovementDemo'

describe('MovementDemo', () => {
  it('starts from the demo balance and says nothing is saved', () => {
    const html = renderToStaticMarkup(<MovementDemo />)
    expect(html).toContain('Fita isolante 20 m')
    expect(html).toContain('Repor 14')
    expect(html).toContain('nada é salvo')
  })

  it('draws one crate per unit, ten to a row', () => {
    const crates = demoCrates(23, 300, 240)
    expect(crates).toHaveLength(23)
    expect(new Set(crates.map((crate) => crate.bottom))).toEqual(new Set([0, 40, 80]))
    expect(crates[22]!.left).toBeGreaterThan(60)
    expect(crates.every((crate) => crate.color === 'ok')).toBe(true)
  })
})
