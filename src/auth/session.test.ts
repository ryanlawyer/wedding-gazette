// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { decodeJwt } from 'jose'
import { createPrintToken, createSessionToken, PRINT_TOKEN_TTL_SECONDS, SESSION_TTL_SECONDS, verifySessionToken } from './session'

const secret = 's'.repeat(32)

describe('session tokens', () => {
  it('round-trips with the right secret', async () => {
    const token = await createSessionToken(secret)
    expect(await verifySessionToken(token, secret)).toBe(true)
  })
  it('rejects wrong secret, tampering, expiry, and garbage', async () => {
    const token = await createSessionToken(secret)
    expect(await verifySessionToken(token, 'w'.repeat(32))).toBe(false)
    expect(await verifySessionToken(token.slice(0, -2) + (token.endsWith('zz') ? 'yy' : 'zz'), secret)).toBe(false)
    const old = await createSessionToken(secret, Date.now() - (SESSION_TTL_SECONDS + 60) * 1000)
    expect(await verifySessionToken(old, secret)).toBe(false)
    expect(await verifySessionToken('garbage', secret)).toBe(false)
  })

  it('keeps the 30-day lifetime for login tokens', async () => {
    const { iat, exp } = decodeJwt(await createSessionToken(secret))
    expect(exp! - iat!).toBe(30 * 24 * 60 * 60)
    const almostExpired = await createSessionToken(secret, Date.now() - (SESSION_TTL_SECONDS - 60) * 1000)
    expect(await verifySessionToken(almostExpired, secret)).toBe(true)
  })
  it('gives headless Chromium a token that outlives the longest render but not 15 minutes', async () => {
    // maxDuration is 300s on PDF export and 120s on Polish; the cap is 15 minutes.
    expect(PRINT_TOKEN_TTL_SECONDS).toBeGreaterThanOrEqual(300)
    expect(PRINT_TOKEN_TTL_SECONDS).toBeLessThanOrEqual(15 * 60)
    const { iat, exp } = decodeJwt(await createPrintToken(secret))
    expect(exp! - iat!).toBe(PRINT_TOKEN_TTL_SECONDS)
    expect(await verifySessionToken(await createPrintToken(secret), secret)).toBe(true)
    const justInside = await createPrintToken(secret, Date.now() - (PRINT_TOKEN_TTL_SECONDS - 60) * 1000)
    expect(await verifySessionToken(justInside, secret)).toBe(true)
    const expired = await createPrintToken(secret, Date.now() - (PRINT_TOKEN_TTL_SECONDS + 60) * 1000)
    expect(await verifySessionToken(expired, secret)).toBe(false)
  })
})
