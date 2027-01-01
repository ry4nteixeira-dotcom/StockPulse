import { describe, expect, it } from 'vitest'

import { toQuery } from './query'

describe('toQuery', () => {
  it('leaves out empty filters', () => {
    expect(toQuery({ page: 2, search: '', category_id: undefined })).toBe('?page=2')
  })

  it('escapes what the person typed', () => {
    expect(toQuery({ search: 'luva & bota' })).toBe('?search=luva+%26+bota')
  })

  it('is empty without filters', () => {
    expect(toQuery({})).toBe('')
  })
})
