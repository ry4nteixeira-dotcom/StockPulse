import { describe, expect, it } from 'vitest'

import { formatDateTime } from './date'

describe('formatDateTime', () => {
  it('shows the São Paulo time of a UTC instant', () => {
    expect(formatDateTime('2027-03-13T02:15:00Z')).toBe('12/03/2027 23:15')
  })
})
