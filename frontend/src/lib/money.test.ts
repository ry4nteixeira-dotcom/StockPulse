import { describe, expect, it } from 'vitest'

import { formatMoney, parseMoney, toMoneyInput } from './money'

describe('money', () => {
  it('shows the API value in reais', () => {
    // Intl separa o símbolo com espaço não quebrável.
    expect(formatMoney('1234.50').replace(/\s/g, ' ')).toBe('R$ 1.234,50')
  })

  it('accepts what a Brazilian types', () => {
    expect(parseMoney('1.234,5')).toBe('1234.5')
    expect(parseMoney(' 0,50 ')).toBe('0.50')
    expect(parseMoney('12.50')).toBe('12.50')
    expect(parseMoney('')).toBe('0')
  })

  // Sem isto, a API lê "1.500" como um real e cinquenta centavos.
  it('reads dots followed by three digits as thousands', () => {
    expect(parseMoney('1.500')).toBe('1500')
    expect(parseMoney('12.000.000')).toBe('12000000')
  })

  it('fills the input with a comma', () => {
    expect(toMoneyInput('12.50')).toBe('12,50')
  })
})
