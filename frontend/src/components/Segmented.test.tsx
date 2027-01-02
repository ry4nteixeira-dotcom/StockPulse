import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Segmented } from './Segmented'

describe('Segmented', () => {
  it('is a group of native radios with one checked', () => {
    const html = renderToStaticMarkup(
      <Segmented
        legend="Tipo"
        name="type"
        options={[
          { value: 'in', label: 'Entrada' },
          { value: 'out', label: 'Saída' },
        ]}
        value="out"
        onChange={() => {}}
      />,
    )
    expect(html.match(/type="radio"/g)).toHaveLength(2)
    expect(html.match(/checked=""/g)).toHaveLength(1)
    expect(html).toContain('translateX(100%)')
  })
})
