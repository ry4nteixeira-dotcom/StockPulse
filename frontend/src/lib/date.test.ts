import { describe, expect, it } from 'vitest'

import { formatDateTime, formatDay } from './date'

describe('formatDateTime', () => {
  it('shows the São Paulo time of a UTC instant', () => {
    expect(formatDateTime('2027-03-13T02:15:00Z')).toBe('12/03/2027 23:15')
  })
})

describe('formatDay', () => {
  it('keeps the calendar day, without moving it by time zone', () => {
    expect(formatDay('2027-03-01')).toBe('01/03')
  })
})
