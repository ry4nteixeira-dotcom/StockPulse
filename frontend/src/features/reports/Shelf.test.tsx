import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'

import { Shelf } from './Shelf'

const product = (id: string, current_stock: number, min_stock: number) => ({
  id,
  sku: id.toUpperCase(),
  name: `Produto ${id}`,
  current_stock,
  min_stock,
})

const render = () =>
  renderToStaticMarkup(
    <MemoryRouter>
      <Shelf items={[product('a', 0, 10), product('b', 38, 30)]} onMove={() => {}} />
    </MemoryRouter>,
  )

describe('Shelf', () => {
  it('says the state in words and links each bin to its product', () => {
    const html = render()
    expect(html).toContain('Esgotado')
    expect(html).toContain('Em dia')
    expect(html).toContain('href="/produtos/a"')
  })

  it('offers to move only the products that need restocking', () => {
    const html = render()
    expect(html.match(/Movimentar/g)).toHaveLength(1)
  })
})
