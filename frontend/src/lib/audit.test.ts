import { describe, expect, it } from 'vitest'

import { actionLabel, describeChanges, groupByDay } from './audit'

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

describe('groupByDay', () => {
  const log = (id: string, created_at: string, action = 'auth.login_succeeded', actor = 'Ana') => ({
    id,
    created_at,
    action,
    actor_name: actor,
    before: null,
    after: null,
  })

  it('splits by the day in São Paulo, not in UTC', () => {
    // 01:00 UTC ainda é 22:00 do dia anterior em São Paulo.
    const days = groupByDay([log('b', '2027-01-02T04:00:00Z'), log('a', '2027-01-02T01:00:00Z')])
    expect(days.map((day) => day.day)).toEqual(['2027-01-02', '2027-01-01'])
  })

  it('joins consecutive repeats and keeps every record', () => {
    const [day] = groupByDay([
      log('c', '2027-01-02T15:00:00Z'),
      log('b', '2027-01-02T14:00:00Z'),
      log('a', '2027-01-02T13:00:00Z', 'auth.logout'),
    ])
    expect(day!.entries.map((entry) => entry.map((item) => item.id))).toEqual([['c', 'b'], ['a']])
  })

  it('does not join different people, nor records with details', () => {
    const detailed = (id: string) => ({
      ...log(id, '2027-01-02T12:00:00Z', 'category.created'),
      after: { name: 'Ferragens' },
    })
    const [day] = groupByDay([
      log('d', '2027-01-02T15:00:00Z'),
      log('c', '2027-01-02T14:00:00Z', 'auth.login_succeeded', 'Bruno'),
      detailed('b'),
      detailed('a'),
    ])
    expect(day!.entries).toHaveLength(4)
  })
})
