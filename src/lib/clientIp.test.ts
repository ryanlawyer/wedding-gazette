// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { clientIp } from './clientIp'

const req = (xff?: string) => new Request('http://x', { headers: xff ? { 'x-forwarded-for': xff } : {} })

describe('clientIp', () => {
  it('uses the rightmost forwarded address so a spoofed leftmost entry cannot dodge the limiter', () => {
    expect(clientIp(req('6.6.6.6, 203.0.113.7'))).toBe('203.0.113.7')
    expect(clientIp(req('203.0.113.7'))).toBe('203.0.113.7')
    expect(clientIp(req())).toBe('local')
  })
})
