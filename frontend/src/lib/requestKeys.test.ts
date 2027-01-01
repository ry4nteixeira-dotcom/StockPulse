import { describe, expect, it } from 'vitest'

import { requestKeys } from './requestKeys'

const numbered = () => {
  let next = 0
  return requestKeys(() => `key-${++next}`)
}

describe('requestKeys', () => {
  it('keeps the key while the same request is sent again', () => {
    const keyFor = numbered()
    const body = { type: 'out', quantity: 7 }

    expect(keyFor(body)).toBe('key-1')
    expect(keyFor({ ...body })).toBe('key-1')
  })

  it('takes a new key when anything in the request changes', () => {
    const keyFor = numbered()
    keyFor({ type: 'out', quantity: 7 })

    expect(keyFor({ type: 'in', quantity: 7 })).toBe('key-2')
    expect(keyFor({ type: 'in', quantity: 8 })).toBe('key-3')
  })
})
