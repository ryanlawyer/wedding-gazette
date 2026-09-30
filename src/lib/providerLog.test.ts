import { afterEach, describe, expect, it, vi } from 'vitest'
import { WritingError } from '@/ai/provider'
import { codesFromBody, geminiCodes, isOutOfCredit, logProviderFailure, safeCode } from './providerLog'

afterEach(() => vi.restoreAllMocks())

describe('provider machine codes', () => {
  it('keeps a well-formed code and drops anything else', () => {
    expect(safeCode('insufficient_quota')).toBe('insufficient_quota')
    expect(safeCode('RESOURCE_EXHAUSTED')).toBe('RESOURCE_EXHAUSTED')
    expect(safeCode('You exceeded your quota, key sk-secret')).toBeNull()
    expect(safeCode('x'.repeat(65))).toBeNull()
    expect(safeCode(429)).toBeNull()
    expect(new WritingError('m', 429, 'sk-secret leaked').code).toBeNull()
  })
  it('reads only the code fields of an error reply, and Gemini status from its message', () => {
    const body = { error: { message: 'sk-secret', type: 'invalid_request_error', code: 'billing_hard_limit_reached' } }
    expect(codesFromBody(body)).toEqual(['billing_hard_limit_reached', 'invalid_request_error'])
    expect(codesFromBody({ error: 'sk-secret' })).toEqual([])
    expect(geminiCodes('{"error":{"code":429,"message":"quota sk-secret","status":"RESOURCE_EXHAUSTED"}}')).toEqual(['RESOURCE_EXHAUSTED'])
    expect(geminiCodes('not json sk-secret')).toEqual([])
  })
  it('counts a 402, or an exhausted-account code or type, as out of credit', () => {
    expect(isOutOfCredit(402, [])).toBe(true)
    expect(isOutOfCredit(429, ['rate_limit_exceeded', 'insufficient_quota'])).toBe(true)
    expect(isOutOfCredit(429, ['billing_not_active'])).toBe(true)
    expect(isOutOfCredit(429, ['rate_limit_exceeded'])).toBe(false)
  })
  it('logs status and code only', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    logProviderFailure('[provider-failure]', { status: 429, code: 'insufficient_quota' }, { route: 'ai/draft' })
    expect(log).toHaveBeenCalledWith('[provider-failure] failed', '{"route":"ai/draft","status":429,"code":"insufficient_quota"}')
  })
})
