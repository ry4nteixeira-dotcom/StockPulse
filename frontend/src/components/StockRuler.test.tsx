import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { StockRuler } from './StockRuler'

describe('StockRuler', () => {
  it('draws an empty outlined track when out of stock, not a filled one', () => {
    const html = renderToStaticMarkup(<StockRuler current={0} minimum={10} />)
    expect(html).toContain('border-danger')
    expect(html).not.toContain('bg-danger')
  })
})
