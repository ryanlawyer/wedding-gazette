import { createHash, randomUUID, timingSafeEqual } from 'node:crypto'
import { jwtVerify, SignJWT } from 'jose'
import type { ConnectorConfig } from './config'

export const CODE_TTL_SECONDS = 60
/** Matches the editor session length. There is no refresh token: Claude signs in again when this runs out. */
export const ACCESS_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30

const key = (secret: string) => new TextEncoder().encode(secret)
const tokenEndpoint = (c: ConnectorConfig) => `${c.origin}/oauth/token`

/** RFC 7636: the S256 challenge for a verifier. */
export const s256 = (verifier: string): string => createHash('sha256').update(verifier).digest('base64url')

export function pkceMatches(verifier: string, challenge: string): boolean {
  const a = Buffer.from(s256(verifier))
  const b = Buffer.from(challenge)
  return a.length === b.length && timingSafeEqual(a, b)
}

export interface CodeBinding {
  clientId: string
  redirectUri: string
  codeChallenge: string
}

/** A signed, 60-second authorization code bound to the client, redirect and PKCE challenge. */
export async function issueAuthCode(c: ConnectorConfig, b: CodeBinding, nowMs = Date.now()): Promise<string> {
  const iat = Math.floor(nowMs / 1000)
  return new SignJWT({ use: 'code', cid: b.clientId, ruri: b.redirectUri, cc: b.codeChallenge })
    .setProtectedHeader({ alg: 'HS256' })
    .setJti(randomUUID())
    .setIssuer(c.origin).setAudience(tokenEndpoint(c))
    .setIssuedAt(iat).setExpirationTime(iat + CODE_TTL_SECONDS)
    .sign(key(c.secret))
}

export interface VerifiedCode extends CodeBinding {
  jti: string
  expSeconds: number
}

export async function readAuthCode(c: ConnectorConfig, code: string, nowMs = Date.now()): Promise<VerifiedCode | null> {
  try {
    const { payload } = await jwtVerify(code, key(c.secret), {
      algorithms: ['HS256'], issuer: c.origin, audience: tokenEndpoint(c), currentDate: new Date(nowMs),
    })
    const { use, cid, ruri, cc, jti, exp } = payload
    if (use !== 'code' || typeof cid !== 'string' || typeof ruri !== 'string' || typeof cc !== 'string' || !jti || !exp) return null
    return { clientId: cid, redirectUri: ruri, codeChallenge: cc, jti, expSeconds: exp }
  } catch {
    return null
  }
}

/** Codes this process has already redeemed (single instance on Render; a multi-instance deploy needs a shared store). */
const usedCodes = new Map<string, number>()

/** Marks the code used. Returns false if it was already redeemed. */
export function consumeCode(jti: string, expSeconds: number, nowMs = Date.now()): boolean {
  for (const [id, exp] of usedCodes) if (exp * 1000 <= nowMs) usedCodes.delete(id)
  if (usedCodes.has(jti)) return false
  usedCodes.set(jti, expSeconds)
  return true
}

/** The connector's access token: its own secret, audience = the MCP URL, never an editor session. */
export async function issueAccessToken(c: ConnectorConfig, nowMs = Date.now()): Promise<string> {
  const iat = Math.floor(nowMs / 1000)
  return new SignJWT({ use: 'mcp-access' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer(c.origin).setAudience(c.mcpUrl)
    .setIssuedAt(iat).setExpirationTime(iat + ACCESS_TOKEN_TTL_SECONDS)
    .sign(key(c.secret))
}

export async function verifyAccessToken(c: ConnectorConfig, token: string, nowMs = Date.now()): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(token, key(c.secret), {
      algorithms: ['HS256'], issuer: c.origin, audience: c.mcpUrl, currentDate: new Date(nowMs),
    })
    return payload.use === 'mcp-access'
  } catch {
    return false
  }
}
