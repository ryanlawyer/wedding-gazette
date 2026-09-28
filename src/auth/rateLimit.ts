export interface RateLimiter {
  hit: (key: string, now?: number) => { allowed: boolean; retryAfterMs: number }
  reset: (key: string) => void
}

/** In-memory sliding-window limiter. Single-instance deploys only. */
export function createRateLimiter({ max, windowMs }: { max: number; windowMs: number }): RateLimiter {
  const hits = new Map<string, number[]>()
  return {
    hit(key, now = Date.now()) {
      const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs)
      if (recent.length >= max) {
        hits.set(key, recent)
        return { allowed: false, retryAfterMs: windowMs - (now - recent[0]) }
      }
      hits.set(key, [...recent, now])
      return { allowed: true, retryAfterMs: 0 }
    },
    reset(key) {
      hits.delete(key)
    },
  }
}
