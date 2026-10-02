import { jwtVerify, SignJWT } from 'jose'

export const SESSION_COOKIE = 'gazette_session'
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30
/** Lifetime of the token handed to headless Chromium: longer than the slowest render (maxDuration 300s), well under 15 minutes. */
export const PRINT_TOKEN_TTL_SECONDS = 10 * 60

const key = (secret: string) => new TextEncoder().encode(secret)

export async function createSessionToken(secret: string, nowMs = Date.now(), ttlSeconds = SESSION_TTL_SECONDS): Promise<string> {
  const iat = Math.floor(nowMs / 1000)
  return new SignJWT({ role: 'editor' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt(iat)
    .setExpirationTime(iat + ttlSeconds)
    .sign(key(secret))
}

/** A short-lived editor token for the headless browser that renders print pages. Never goes in a login cookie. */
export const createPrintToken = (secret: string, nowMs = Date.now()): Promise<string> =>
  createSessionToken(secret, nowMs, PRINT_TOKEN_TTL_SECONDS)

export async function verifySessionToken(token: string, secret: string): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(token, key(secret), { algorithms: ['HS256'] })
    return payload.role === 'editor'
  } catch {
    return false
  }
}
