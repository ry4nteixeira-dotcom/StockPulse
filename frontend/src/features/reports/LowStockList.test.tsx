import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'

import type { Product } from '../catalog/api'
import { LowStockList } from './LowStockList'

const product = {
  id: '1',
  name: 'Fita isolante',
  sku: 'FIT-20',
  current_stock: 6,
  min_stock: 20,
} as Product

const render = (onMove?: (product: Product) => void) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <LowStockList items={[product]} onMove={onMove} />
    </MemoryRouter>,
  )

describe('LowStockList', () => {
  it('offers to move the product when a handler is given', () => {
    expect(render(() => {})).toContain('Movimentar')
  })

  it('has no action without a handler', () => {
    expect(render()).not.toContain('Movimentar')
  })
})
