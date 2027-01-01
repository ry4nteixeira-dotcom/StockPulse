import { describe, expect, it } from 'vitest'

import { actionLabel, describeChanges } from './audit'

describe('actionLabel', () => {
  it('says what happened in Portuguese', () => {
    expect(actionLabel('stock.adjusted')).toBe('Ajustou o estoque')
  })

  it('keeps an unknown action readable instead of hiding it', () => {
    expect(actionLabel('new.action')).toBe('new.action')
  })
})

describe('describeChanges', () => {
  it('shows before and after in the words of the screen', () => {
    expect(describeChanges({ role: 'operator' }, { role: 'admin' })).toEqual([
      'papel: Operador → Administrador',
    ])
    expect(describeChanges({ is_active: true }, { is_active: false })).toEqual([
      'situação: ativo → desativado',
    ])
  })

  it('lists the values of something created or removed', () => {
    expect(describeChanges(null, { name: 'Ferragens' })).toEqual(['nome: Ferragens'])
    expect(describeChanges({ name: 'Ferragens' }, null)).toEqual(['nome: Ferragens'])
  })

  it('summarizes a movement by the balance it changed', () => {
    const after = {
      product_id: 'x',
      type: 'out',
      quantity_delta: -30,
      stock_before: 36,
      stock_after: 6,
      reason: 'Pedido',
    }
    expect(describeChanges(null, after)).toEqual(['saldo: 36 → 6', 'justificativa: Pedido'])
  })

  it('never shows internal ids', () => {
    expect(describeChanges({ category_id: 'a1' }, { category_id: null })).toEqual([
      'categoria alterada',
    ])
    expect(describeChanges(null, { category_id: 'a1' })).toEqual([])
  })

  it('formats money and empty values', () => {
    const [cost] = describeChanges({ cost_price: '0.00' }, { cost_price: '12.50' })
    expect(cost?.replace(/\s/g, ' ')).toBe('custo: R$ 0,00 → R$ 12,50')
    expect(describeChanges({ description: '' }, { description: 'Azul' })).toEqual([
      'descrição: (vazio) → Azul',
    ])
  })
})
