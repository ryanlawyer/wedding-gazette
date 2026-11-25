import { createHash, randomUUID, timingSafeEqual } from 'node:crypto'
import { jwtVerify, SignJWT } from 'jose'
import type { ConnectorConfig } from './config'

export const CODE_TTL_SECONDS = 60
/** One day. Claude trades its refresh token for a new one; rotating MCP_TOKEN_SECRET revokes both. */
export const ACCESS_TOKEN_TTL_SECONDS = 60 * 60 * 24
/** Thirty days, renewed on every refresh, so a connector in use never asks for the passphrase again. */
export const REFRESH_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30
/** No refresh chain outlives this, counted from the passphrase sign-in that started it. */
export const SIGN_IN_MAX_AGE_SECONDS = 60 * 60 * 24 * 90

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
  // Expired by now: refuse before pruning, or a request verified just before expiry could reuse a pruned id.
  if (expSeconds * 1000 <= nowMs) return false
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

/**
 * A stateless refresh token: audience = the token endpoint (never the MCP URL, so it is not an access token),
 * use = 'mcp-refresh' (so an auth code, which shares the audience, is not one either).
 * `sat` is the passphrase sign-in time; it is copied on every refresh and caps the chain at 90 days.
 */
export async function issueRefreshToken(
  c: ConnectorConfig, clientId: string, signedInAt: number, nowMs = Date.now(),
): Promise<string> {
  const iat = Math.floor(nowMs / 1000)
  const exp = Math.min(iat + REFRESH_TOKEN_TTL_SECONDS, signedInAt + SIGN_IN_MAX_AGE_SECONDS)
  return new SignJWT({ use: 'mcp-refresh', cid: clientId, sat: signedInAt })
    .setProtectedHeader({ alg: 'HS256' })
    .setJti(randomUUID())
    .setIssuer(c.origin).setAudience(tokenEndpoint(c))
    .setIssuedAt(iat).setExpirationTime(exp)
    .sign(key(c.secret))
}

export interface RefreshGrant {
  clientId: string
  /** Sign-in time in seconds. */
  signedInAt: number
}

/** The client and sign-in time of a refresh token, or null if it is not a valid, unexpired refresh token. */
export async function readRefreshToken(c: ConnectorConfig, token: string, nowMs = Date.now()): Promise<RefreshGrant | null> {
  try {
    const { payload } = await jwtVerify(token, key(c.secret), {
      algorithms: ['HS256'], issuer: c.origin, audience: tokenEndpoint(c), currentDate: new Date(nowMs),
    })
    const { use, cid, sat } = payload
    if (use !== 'mcp-refresh' || typeof cid !== 'string' || typeof sat !== 'number' || !Number.isInteger(sat)) return null
    return { clientId: cid, signedInAt: sat }
  } catch {
    return null
  }
}

/** True once the sign-in that started a refresh chain is 90 days old or more. */
export const signInTooOld = (signedInAt: number, nowMs = Date.now()): boolean =>
  Math.floor(nowMs / 1000) - signedInAt >= SIGN_IN_MAX_AGE_SECONDS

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
