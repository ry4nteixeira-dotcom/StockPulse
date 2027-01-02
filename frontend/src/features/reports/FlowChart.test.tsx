import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { FlowChart } from './FlowChart'

const DAYS = [
  { date: '2027-01-01', entries: 40, exits: 0 },
  { date: '2027-01-02', entries: 0, exits: 12 },
]

describe('FlowChart', () => {
  it('shows totals and offers every number without a pointer', () => {
    const html = renderToStaticMarkup(<FlowChart days={DAYS} />)
    expect(html).toContain('role="slider"')
    expect(html).toContain('02/01: entraram 0, saíram 12')
    expect(html).toContain('Ver em tabela')
  })

  it('says so when nothing moved', () => {
    const html = renderToStaticMarkup(
      <FlowChart days={[{ date: '2027-01-01', entries: 0, exits: 0 }]} />,
    )
    expect(html).toContain('Nenhuma entrada ou saída')
  })
})
