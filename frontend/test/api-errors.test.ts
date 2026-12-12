import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios'
import { describe, expect, it } from 'vitest'
import { getErrorCode, getErrorMessage, getFieldErrors } from '../src/lib/api'

function apiError(status: number, data: unknown) {
  const config = { headers: new AxiosHeaders() }
  const response = { status, data, statusText: '', headers: {}, config } as AxiosResponse
  return new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, null, response)
}

describe('API error helpers', () => {
  it('uses the message the server sent', () => {
    expect(getErrorMessage(apiError(409, { message: 'This residence already exists' }))).toBe('This residence already exists')
  })

  it('explains a dropped connection', () => {
    const offline = new AxiosError('Network Error', 'ERR_NETWORK')
    expect(getErrorMessage(offline)).toMatch(/cannot reach the server/i)
  })

  it('reads field errors and error codes from details', () => {
    const err = apiError(400, { message: 'Validation failed', details: { name: 'Name is too short' } })
    expect(getFieldErrors(err)).toEqual({ name: 'Name is too short' })
    expect(getErrorCode(apiError(403, { message: 'Confirm', details: { code: 'EMAIL_NOT_VERIFIED' } }))).toBe('EMAIL_NOT_VERIFIED')
    expect(getErrorCode(new Error('plain'))).toBeUndefined()
  })
})
