import { createRateLimiter } from '@/auth/rateLimit'

/** Shared limiter for the two image routes (generate, stylize): 10 per minute per caller. */
export const imageLimiter = createRateLimiter({ max: 10, windowMs: 60_000 })
