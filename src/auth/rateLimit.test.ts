// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createRateLimiter } from './rateLimit'

describe('rate limiter', () => {
  it('allows max hits per window then blocks with retryAfter, per key', () => {
    const rl = createRateLimiter({ max: 5, windowMs: 1000 })
    for (let i = 0; i < 5; i++) expect(rl.hit('a', 0).allowed).toBe(true)
    const blocked = rl.hit('a', 100)
    expect(blocked.allowed).toBe(false)
    expect(blocked.retryAfterMs).toBe(900)
    expect(rl.hit('b', 100).allowed).toBe(true)
  })
  it('frees up when the window slides and on reset', () => {
    const rl = createRateLimiter({ max: 2, windowMs: 1000 })
    rl.hit('a', 0); rl.hit('a', 0)
    expect(rl.hit('a', 999).allowed).toBe(false)
    expect(rl.hit('a', 1001).allowed).toBe(true)
    rl.reset('a')
    expect(rl.hit('a', 1001).allowed).toBe(true)
  })
})
