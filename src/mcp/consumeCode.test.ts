// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { consumeCode } from './tokens'

describe('consumeCode', () => {
  it('lets an id be used once', () => {
    const exp = Math.floor(Date.now() / 1000) + 60
    expect(consumeCode('once-1', exp)).toBe(true)
    expect(consumeCode('once-1', exp)).toBe(false)
  })

  it('refuses an id at or after its expiry, so two requests on an expiring token cannot both pass', () => {
    const now = Date.now()
    const exp = Math.floor(now / 1000) + 1
    const atExpiry = exp * 1000
    expect(consumeCode('edge-1', exp, atExpiry)).toBe(false)
    expect(consumeCode('edge-1', exp, atExpiry + 5)).toBe(false)
  })
})
