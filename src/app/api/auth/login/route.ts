import { z } from 'zod'
import { checkPassphrase } from '@/auth/passphrase'
import { createRateLimiter } from '@/auth/rateLimit'
import { createSessionToken, SESSION_COOKIE, SESSION_TTL_SECONDS } from '@/auth/session'
import { env } from '@/config/env'
import { fail, ok } from '@/lib/apiResponse'
import { clientIp } from '@/lib/clientIp'

const bodySchema = z.object({ passphrase: z.string().min(1).max(200) })
const limiter = createRateLimiter({ max: 5, windowMs: 15 * 60 * 1000 })

export async function POST(req: Request) {
  const key = clientIp(req)
  const { allowed, retryAfterMs } = limiter.hit(key)
  if (!allowed) {
    return fail('Too many attempts. Try again later.', 429, { 'Retry-After': String(Math.ceil(retryAfterMs / 1000)) })
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail('Passphrase is required.', 400)
  if (!checkPassphrase(parsed.data.passphrase, env().EDITOR_PASSPHRASE)) return fail('Wrong passphrase.', 401)

  limiter.reset(key)
  const token = await createSessionToken(env().SESSION_SECRET)
  const res = ok({ loggedIn: true })
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true, sameSite: 'lax', secure: env().NODE_ENV === 'production', path: '/', maxAge: SESSION_TTL_SECONDS,
  })
  return res
}
