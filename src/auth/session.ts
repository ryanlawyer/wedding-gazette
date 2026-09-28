import { jwtVerify, SignJWT } from 'jose'

export const SESSION_COOKIE = 'gazette_session'
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30

const key = (secret: string) => new TextEncoder().encode(secret)

export async function createSessionToken(secret: string, nowMs = Date.now()): Promise<string> {
  const iat = Math.floor(nowMs / 1000)
  return new SignJWT({ role: 'editor' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt(iat)
    .setExpirationTime(iat + SESSION_TTL_SECONDS)
    .sign(key(secret))
}

export async function verifySessionToken(token: string, secret: string): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(token, key(secret), { algorithms: ['HS256'] })
    return payload.role === 'editor'
  } catch {
    return false
  }
}
