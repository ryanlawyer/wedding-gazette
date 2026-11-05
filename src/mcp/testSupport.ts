import { randomBytes } from 'node:crypto'
import { authorizeSubmit } from './authorize'
import { CLIENT_ID, REDIRECT_URI } from './config'
import { tokenEndpoint } from './token'
import { s256 } from './tokens'

/** Made-up values for tests only. */
export const ORIGIN = 'https://gazette.test'
export const PASSPHRASE = 'test passphrase 123'
export const baseEnv = {
  DATABASE_URL: 'postgresql://unused',
  EDITOR_PASSPHRASE: PASSPHRASE,
  SESSION_SECRET: 's'.repeat(40),
  MCP_TOKEN_SECRET: 'm'.repeat(40),
  PUBLIC_URL: ORIGIN,
  NODE_ENV: 'test' as 'test' | 'production' | 'development',
}

export function pkce() {
  const verifier = randomBytes(32).toString('base64url')
  return { verifier, challenge: s256(verifier) }
}

export const authParams = (challenge: string, over: Record<string, string> = {}): Record<string, string> => ({
  response_type: 'code', client_id: CLIENT_ID, redirect_uri: REDIRECT_URI,
  code_challenge: challenge, code_challenge_method: 'S256', state: 'state-123', ...over,
})

const FORM = 'application/x-www-form-urlencoded'

export const authorizePost = (params: Record<string, string>, passphrase: string, ip = '203.0.113.7'): Request =>
  new Request(`${ORIGIN}/oauth/authorize`, {
    method: 'POST', headers: { 'content-type': FORM, 'cf-connecting-ip': ip },
    body: new URLSearchParams({ ...params, passphrase }),
  })

export const tokenPost = (fields: Record<string, string>): Request =>
  new Request(`${ORIGIN}/oauth/token`, { method: 'POST', headers: { 'content-type': FORM }, body: new URLSearchParams(fields) })

/** Sign in with the right passphrase and return the code Claude would receive. */
export async function signIn(challenge: string, ip = '203.0.113.7', over: Record<string, string> = {}): Promise<string> {
  const res = await authorizeSubmit(authorizePost(authParams(challenge, over), PASSPHRASE, ip))
  const code = new URL(res.headers.get('location') ?? 'https://none.invalid').searchParams.get('code')
  if (!code) throw new Error(`sign-in did not redirect (status ${res.status})`)
  return code
}

export const tokenFields = (code: string, verifier: string, over: Record<string, string> = {}): Record<string, string> => ({
  grant_type: 'authorization_code', code, redirect_uri: REDIRECT_URI, client_id: CLIENT_ID, code_verifier: verifier, ...over,
})

/** Run the whole flow and return the access token. */
export async function getAccessToken(ip?: string): Promise<string> {
  const { verifier, challenge } = pkce()
  const res = await tokenEndpoint(tokenPost(tokenFields(await signIn(challenge, ip), verifier)))
  return ((await res.json()) as { access_token: string }).access_token
}

export const mcpPost = (token: string | null, body: unknown): Request =>
  new Request(`${ORIGIN}/api/mcp`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json', accept: 'application/json, text/event-stream',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  })

export const rpc = (method: string, params?: unknown) => ({ jsonrpc: '2.0', id: 1, method, params })
