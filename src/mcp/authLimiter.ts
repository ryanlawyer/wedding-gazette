import { createRateLimiter } from '@/auth/rateLimit'

/** Passphrase attempts on the connector sign-in page: the same policy as /login, but its own counter. */
export const authorizeLimiter = createRateLimiter({ max: 5, windowMs: 15 * 60 * 1000 })
