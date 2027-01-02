import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { MovementPreview } from './MovementPreview'

const render = (preview: number | null) =>
  renderToStaticMarkup(<MovementPreview balance={6} preview={preview} minimum={20} />)

describe('MovementPreview', () => {
  it('says how much will be missing after the movement', () => {
    expect(render(2)).toContain('Repor 18')
  })

  it('says the product will be out of stock', () => {
    expect(render(0)).toContain('Esgotado')
  })

  it('shows no state before a quantity is typed', () => {
    expect(render(null)).not.toMatch(/Repor|Esgotado|Em dia/)
  })

  it('warns about a withdrawal larger than the balance, without a state', () => {
    const html = render(-1)
    expect(html).toContain('A saída é maior que o saldo.')
    expect(html).not.toMatch(/Repor|Esgotado|passa a/)
  })
})
