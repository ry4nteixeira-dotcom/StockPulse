import { describe, expect, it } from 'vitest'

import { dayLabel } from './date'

describe('dayLabel', () => {
  const now = new Date('2027-01-02T15:00:00Z')

  it('names today and yesterday', () => {
    expect(dayLabel('2027-01-02', now)).toBe('Hoje')
    expect(dayLabel('2027-01-01', now)).toBe('Ontem')
  })

  it('writes other days in full, with the year only when it differs', () => {
    expect(dayLabel('2026-12-30', now)).toBe('Quarta-feira, 30 de dezembro de 2026')
    expect(dayLabel('2027-01-02', new Date('2027-03-01T15:00:00Z'))).toBe('Sábado, 2 de janeiro')
  })
})
