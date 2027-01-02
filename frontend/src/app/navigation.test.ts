import { describe, expect, it } from 'vitest'

import { navigationFor, tabFor } from './navigation'

describe('navigation', () => {
  it('calls each screen by one name only', () => {
    expect(navigationFor('admin').map((item) => item.label)).toEqual([
      'Início',
      'Produtos',
      'Histórico',
      'Relatórios',
      'Usuários',
      'Auditoria',
      'Conta',
    ])
    expect(navigationFor('admin').some((item) => 'short' in item)).toBe(false)
  })

  it('has five phone tabs for every role', () => {
    for (const role of ['admin', 'operator']) {
      expect(navigationFor(role).filter((item) => item.tab)).toHaveLength(5)
    }
  })

  it('highlights the account tab on the screens reached from it', () => {
    expect(tabFor('/usuarios')).toBe('/conta')
    expect(tabFor('/auditoria')).toBe('/conta')
    expect(tabFor('/produtos/abc')).toBe('/produtos')
    expect(tabFor('/')).toBe('/')
  })
})
