// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createSessionToken, SESSION_TTL_SECONDS, verifySessionToken } from './session'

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
})
