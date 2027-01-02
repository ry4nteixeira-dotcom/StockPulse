import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Filters } from './Filters'

const render = (active: number) =>
  renderToStaticMarkup(
    <Filters active={active} onClear={() => {}} className="">
      <input />
    </Filters>,
  )

describe('Filters', () => {
  it('starts closed and says so', () => {
    expect(render(0)).toContain('aria-expanded="false"')
  })

  it('says how many filters are on, in words too, and offers to clear them', () => {
    expect(render(2)).toMatch(/2<span class="sr-only"> ativos/)
    expect(render(1)).toMatch(/1<span class="sr-only"> ativo</)
    expect(render(2)).toContain('Limpar')
    expect(render(0)).not.toContain('Limpar')
  })
})
