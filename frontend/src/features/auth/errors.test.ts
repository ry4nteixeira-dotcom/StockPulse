import { describe, expect, it } from 'vitest'

import { ApiError } from '../../lib/http'
import { describeError } from './errors'

describe('describeError', () => {
  it('uses the API message for business errors', () => {
    const error = new ApiError(409, 'email_taken', 'Este e-mail já está cadastrado.')
    expect(describeError(error)).toEqual(['Este e-mail já está cadastrado.'])
  })

  it('explains each invalid field in Portuguese', () => {
    const error = new ApiError(422, 'validation_error', 'Dados inválidos.', 'id', [
      { field: 'email', message: 'value is not a valid email address' },
      { field: 'password', message: 'String should have at least 12 characters' },
    ])
    expect(describeError(error)).toEqual([
      'Informe um e-mail válido.',
      'A senha precisa ter de 12 a 128 caracteres.',
    ])
  })

  it('falls back to the API message for an unknown field', () => {
    const error = new ApiError(422, 'validation_error', 'Dados inválidos.', 'id', [
      { field: 'other', message: 'x' },
    ])
    expect(describeError(error)).toEqual(['Dados inválidos.'])
  })
})
