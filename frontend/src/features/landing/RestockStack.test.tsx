import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { RestockStack } from './RestockStack'

describe('RestockStack', () => {
  it('stacks two cards behind the most critical one, labelled as example data', () => {
    const html = renderToStaticMarkup(<RestockStack />)
    expect(html).toContain('Luva nitrílica G')
    expect(html).toContain('Repor 14')
    expect(html).toContain('Repor 60')
    expect(html).toContain('dados da demonstração')
  })
})
