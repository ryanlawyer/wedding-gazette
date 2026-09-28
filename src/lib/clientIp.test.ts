// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { clientIp } from './clientIp'

const req = (headers: Record<string, string> = {}) => new Request('http://x', { headers })

describe('clientIp', () => {
  it('prefers the edge-set client address headers (Render sits behind Cloudflare)', () => {
    expect(clientIp(req({ 'cf-connecting-ip': '203.0.113.7', 'x-forwarded-for': '6.6.6.6, 10.0.0.1' }))).toBe('203.0.113.7')
    expect(clientIp(req({ 'true-client-ip': '203.0.113.8', 'x-forwarded-for': '6.6.6.6, 10.0.0.1' }))).toBe('203.0.113.8')
  })
  it('never keys on a private proxy hop, which would lump every visitor together', () => {
    expect(clientIp(req({ 'x-forwarded-for': '203.0.113.9, 10.1.2.3' }))).toBe('203.0.113.9')
    expect(clientIp(req({ 'x-forwarded-for': '198.51.100.2, 172.16.0.4, 192.168.1.1' }))).toBe('198.51.100.2')
  })
  it('uses the rightmost public forwarded address so a spoofed leftmost entry cannot dodge the limiter', () => {
    expect(clientIp(req({ 'x-forwarded-for': '6.6.6.6, 203.0.113.7' }))).toBe('203.0.113.7')
  })
  it('falls back to local when nothing is forwarded', () => {
    expect(clientIp(req())).toBe('local')
  })
})
