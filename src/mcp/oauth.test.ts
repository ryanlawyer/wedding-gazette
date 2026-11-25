// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSessionToken, verifySessionToken } from '@/auth/session'
import { authorizeForm, authorizeSubmit } from './authorize'
import { authorizeLimiter } from './authLimiter'
import { authorizationServerMetadata, protectedResourceMetadata } from './metadata'
import { handleMcp } from './endpoint'
import { tokenEndpoint } from './token'
import { decodeJwt } from 'jose'
import { issueAuthCode, issueRefreshToken } from './tokens'
import {
  authorizePost, authParams, baseEnv, getAccessToken, mcpPost, ORIGIN, PASSPHRASE, pkce, rpc, signIn, tokenFields, tokenPost,
} from './testSupport'

const fake = vi.hoisted(() => ({ env: {} as Record<string, unknown> }))
vi.mock('@/config/env', () => ({ env: () => fake.env }))

const get = (path: string) => new Request(`${ORIGIN}${path}`)
const form = (params: Record<string, string>) => `/oauth/authorize?${new URLSearchParams(params)}`

beforeEach(() => {
  fake.env = { ...baseEnv }
  authorizeLimiter.reset('203.0.113.7')
})

describe('discovery', () => {
  it('serves protected-resource metadata naming the MCP URL and this issuer', async () => {
    const body = await protectedResourceMetadata(get('/.well-known/oauth-protected-resource')).json()
    expect(body.resource).toBe(`${ORIGIN}/api/mcp`)
    expect(body.authorization_servers[0]).toBe(ORIGIN)
  })
  it('serves authorization-server metadata with PKCE only and no registration', async () => {
    const body = await authorizationServerMetadata(get('/.well-known/oauth-authorization-server')).json()
    expect(body).toEqual({
      issuer: ORIGIN,
      authorization_endpoint: `${ORIGIN}/oauth/authorize`,
      token_endpoint: `${ORIGIN}/oauth/token`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      scopes_supported: ['offline_access'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'],
    })
  })
  it('takes the origin from PUBLIC_URL, not the Host header', async () => {
    const body = await protectedResourceMetadata(new Request('https://evil.example/.well-known/oauth-protected-resource', { headers: { host: 'evil.example' } })).json()
    expect(body.resource).toBe(`${ORIGIN}/api/mcp`)
  })
  it('answers 401 with resource_metadata when there is no token', async () => {
    const res = await handleMcp(mcpPost(null, rpc('tools/list')))
    expect(res.status).toBe(401)
    expect(res.headers.get('www-authenticate')).toBe(`Bearer resource_metadata="${ORIGIN}/.well-known/oauth-protected-resource"`)
  })
})

describe('connector not configured', () => {
  it('answers 503 on every connector route without MCP_TOKEN_SECRET', async () => {
    fake.env = { ...baseEnv, MCP_TOKEN_SECRET: undefined }
    const { challenge } = pkce()
    const responses = await Promise.all([
      handleMcp(mcpPost(null, rpc('tools/list'))),
      tokenEndpoint(tokenPost({})),
      authorizeForm(get(form(authParams(challenge)))),
      authorizeSubmit(authorizePost(authParams(challenge), PASSPHRASE)),
      protectedResourceMetadata(get('/x')),
      authorizationServerMetadata(get('/x')),
    ])
    expect(responses.map((r) => r.status)).toEqual([503, 503, 503, 503, 503, 503])
  })
  it('production without PUBLIC_URL is not configured (a Host header never picks the origin)', async () => {
    fake.env = { ...baseEnv, NODE_ENV: 'production', PUBLIC_URL: undefined }
    expect(protectedResourceMetadata(get('/x')).status).toBe(503)
  })
  it('production with a plain-http PUBLIC_URL is not configured', async () => {
    fake.env = { ...baseEnv, NODE_ENV: 'production', PUBLIC_URL: 'http://gazette.example' }
    expect(protectedResourceMetadata(get('/x')).status).toBe(503)
    fake.env = { ...baseEnv, NODE_ENV: 'production', PUBLIC_URL: 'https://gazette.example' }
    expect(protectedResourceMetadata(get('/x')).status).toBe(200)
  })
  it('development falls back to the request origin, ignoring the process environment', async () => {
    vi.stubEnv('INTERNAL_URL', 'http://127.0.0.1:9999')
    fake.env = { ...baseEnv, NODE_ENV: 'development', PUBLIC_URL: undefined }
    const body = await protectedResourceMetadata(get('/x')).json()
    vi.unstubAllEnvs()
    expect(body.resource).toBe(`${ORIGIN}/api/mcp`)
  })
  it('development prefers INTERNAL_URL from the env config over the request origin', async () => {
    fake.env = { ...baseEnv, NODE_ENV: 'development', PUBLIC_URL: undefined, INTERNAL_URL: 'http://127.0.0.1:4100' }
    const body = await protectedResourceMetadata(get('/x')).json()
    expect(body.resource).toBe('http://127.0.0.1:4100/api/mcp')
  })
})

describe('/oauth/authorize', () => {
  it('shows the passphrase form naming claude.ai', async () => {
    const res = authorizeForm(get(form(authParams(pkce().challenge))))
    expect(res.status).toBe(200)
    const html = await res.text()
    expect(html).toContain('claude.ai')
    expect(html).toContain('type="password"')
  })
  it('shows an error and never redirects for a wrong redirect_uri or client_id', async () => {
    const { challenge } = pkce()
    const overrides: Record<string, string>[] = [{ redirect_uri: 'https://evil.example/cb' }, { redirect_uri: 'https://claude.ai/api/mcp/auth_callback/x' }, { client_id: 'other' }]
    for (const over of overrides) {
      const get1 = authorizeForm(get(form(authParams(challenge, over))))
      const post = await authorizeSubmit(authorizePost(authParams(challenge, over), PASSPHRASE))
      for (const res of [get1, post]) {
        expect(res.status).toBe(400)
        expect(res.headers.get('location')).toBeNull()
      }
    }
  })
  it('requires S256 PKCE and a state', () => {
    const { challenge } = pkce()
    expect(authorizeForm(get(form(authParams(challenge, { code_challenge_method: 'plain' })))).status).toBe(400)
    expect(authorizeForm(get(form(authParams(challenge, { state: '' })))).status).toBe(400)
    expect(authorizeForm(get(form(authParams(challenge, { response_type: 'token' })))).status).toBe(400)
  })
  it('redirects to Claude with a code and the state on the right passphrase', async () => {
    const res = await authorizeSubmit(authorizePost(authParams(pkce().challenge), PASSPHRASE))
    const target = new URL(res.headers.get('location') ?? '')
    expect(res.status).toBe(303)
    expect(`${target.origin}${target.pathname}`).toBe('https://claude.ai/api/mcp/auth_callback')
    expect(target.searchParams.get('state')).toBe('state-123')
    expect(target.searchParams.get('code')).toBeTruthy()
  })
  it('rejects a wrong passphrase on the page, and the limiter counts it', async () => {
    const params = authParams(pkce().challenge)
    const wrong = await authorizeSubmit(authorizePost(params, 'not the passphrase'))
    expect(wrong.status).toBe(401)
    expect(wrong.headers.get('location')).toBeNull()
    expect(await wrong.text()).toContain('Wrong passphrase.')
    for (let i = 0; i < 4; i++) await authorizeSubmit(authorizePost(params, 'still wrong'))
    const locked = await authorizeSubmit(authorizePost(params, PASSPHRASE))
    expect(locked.status).toBe(429)
    expect(locked.headers.get('location')).toBeNull()
  })
})

describe('/oauth/token', () => {
  it('trades a code and verifier for a 24-hour bearer token and a refresh token', async () => {
    const { verifier, challenge } = pkce()
    const res = await tokenEndpoint(tokenPost(tokenFields(await signIn(challenge), verifier)))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body).toEqual({ access_token: expect.any(String), token_type: 'Bearer', expires_in: 60 * 60 * 24, refresh_token: expect.any(String) })
  })
  it('refuses a PKCE mismatch with invalid_grant', async () => {
    const { challenge } = pkce()
    const res = await tokenEndpoint(tokenPost(tokenFields(await signIn(challenge), pkce().verifier)))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toBe('invalid_grant')
  })
  it('refuses a reused code with invalid_grant', async () => {
    const { verifier, challenge } = pkce()
    const fields = tokenFields(await signIn(challenge), verifier)
    expect((await tokenEndpoint(tokenPost(fields))).status).toBe(200)
    const again = await tokenEndpoint(tokenPost(fields))
    expect(again.status).toBe(400)
    expect((await again.json()).error).toBe('invalid_grant')
  })
  it('refuses an expired code', async () => {
    const { verifier, challenge } = pkce()
    const cfg = { secret: baseEnv.MCP_TOKEN_SECRET, origin: ORIGIN, mcpUrl: `${ORIGIN}/api/mcp` }
    const old = await issueAuthCode(cfg, { clientId: 'gazette-desk', redirectUri: 'https://claude.ai/api/mcp/auth_callback', codeChallenge: challenge }, Date.now() - 120_000)
    const res = await tokenEndpoint(tokenPost(tokenFields(old, verifier)))
    expect((await res.json()).error).toBe('invalid_grant')
  })
  it('refuses an oversized body on the token and sign-in endpoints', async () => {
    const big = { padding: 'x'.repeat(20_000) }
    const token = await tokenEndpoint(tokenPost(big))
    expect(token.status).toBe(400)
    expect((await token.json()).error).toBe('invalid_request')
    const signInRes = await authorizeSubmit(authorizePost(authParams(pkce().challenge, big), PASSPHRASE))
    expect(signInRes.status).toBe(413)
    expect(signInRes.headers.get('location')).toBeNull()
  })
  it('refuses a different redirect_uri, a bad grant type and a non-form body', async () => {
    const { verifier, challenge } = pkce()
    const code = await signIn(challenge)
    const wrongRedirect = await tokenEndpoint(tokenPost(tokenFields(code, verifier, { redirect_uri: 'https://claude.ai/other' })))
    expect((await wrongRedirect.json()).error).toBe('invalid_grant')
    const badGrant = await tokenEndpoint(tokenPost(tokenFields(code, verifier, { grant_type: 'password' })))
    expect((await badGrant.json()).error).toBe('unsupported_grant_type')
    const json = await tokenEndpoint(new Request(`${ORIGIN}/oauth/token`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }))
    expect((await json.json()).error).toBe('invalid_request')
  })
})

describe('Claude Code loopback redirect', () => {
  const LOCAL = 'http://localhost:53682/callback'
  it('signs in with a localhost callback, names Claude Code on the page, and reaches a working token', async () => {
    const { verifier, challenge } = pkce()
    const html = await authorizeForm(get(form(authParams(challenge, { redirect_uri: LOCAL, scope: 'offline_access' })))).text()
    expect(html).toContain('Claude Code on this computer (localhost)')
    const res = await authorizeSubmit(authorizePost(authParams(challenge, { redirect_uri: LOCAL }), PASSPHRASE))
    const target = new URL(res.headers.get('location') ?? '')
    expect(`${target.origin}${target.pathname}`).toBe(LOCAL)
    const token = await tokenEndpoint(tokenPost(tokenFields(target.searchParams.get('code') ?? '', verifier, { redirect_uri: LOCAL })))
    const { access_token: accessToken } = await token.json()
    expect((await handleMcp(mcpPost(accessToken, rpc('tools/list')))).status).toBe(200)
  })
  it('accepts a 127.0.0.1 callback', () => {
    const res = authorizeForm(get(form(authParams(pkce().challenge, { redirect_uri: 'http://127.0.0.1:8080/callback' }))))
    expect(res.status).toBe(200)
  })
  it('shows the error page for a non-loopback http host, and never redirects', async () => {
    const params = authParams(pkce().challenge, { redirect_uri: 'http://evil.example/callback' })
    expect(authorizeForm(get(form(params))).status).toBe(400)
    const post = await authorizeSubmit(authorizePost(params, PASSPHRASE))
    expect(post.status).toBe(400)
    expect(post.headers.get('location')).toBeNull()
  })
})

describe('refresh grant', () => {
  async function firstTokens() {
    const { verifier, challenge } = pkce()
    const res = await tokenEndpoint(tokenPost(tokenFields(await signIn(challenge), verifier)))
    return (await res.json()) as { access_token: string; refresh_token: string }
  }
  const refresh = (token: string) => tokenPost({ grant_type: 'refresh_token', refresh_token: token, client_id: 'gazette-desk' })

  it('returns a working access token and a new refresh token', async () => {
    const first = await firstTokens()
    const res = await tokenEndpoint(refresh(first.refresh_token))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.refresh_token).toEqual(expect.any(String))
    expect(body.refresh_token).not.toBe(first.refresh_token)
    expect((await handleMcp(mcpPost(body.access_token, rpc('tools/list')))).status).toBe(200)
  })
  it('refuses an access token or an auth code sent as a refresh token with invalid_grant', async () => {
    const first = await firstTokens()
    const code = await signIn(pkce().challenge)
    for (const token of [first.access_token, code]) {
      const res = await tokenEndpoint(refresh(token))
      expect(res.status).toBe(400)
      expect((await res.json()).error).toBe('invalid_grant')
    }
  })
  it('caps a refresh chain at 90 days after the passphrase sign-in', async () => {
    const cfg = { secret: baseEnv.MCP_TOKEN_SECRET, origin: ORIGIN, mcpUrl: `${ORIGIN}/api/mcp` }
    const DAY = 24 * 60 * 60
    const now = Math.floor(Date.now() / 1000)
    const yesterdayMs = (now - DAY) * 1000
    // Signed in 89 days ago, last refreshed yesterday: still works, and the new token ends at the 90-day cap.
    const recent = await issueRefreshToken(cfg, 'gazette-desk', now - 89 * DAY, yesterdayMs)
    const ok = await tokenEndpoint(refresh(recent))
    expect(ok.status).toBe(200)
    const next = decodeJwt((await ok.json()).refresh_token)
    expect(next.sat).toBe(now - 89 * DAY)
    expect(next.exp).toBe(now + DAY)
    // Signed in 91 days ago: refused even though this token itself has not expired.
    const old = await issueRefreshToken(cfg, 'gazette-desk', now - 91 * DAY, yesterdayMs)
    const refused = await tokenEndpoint(refresh(old))
    expect(refused.status).toBe(400)
    expect((await refused.json()).error).toBe('invalid_grant')
  })
  it('does not let a refresh token act as an access token', async () => {
    const first = await firstTokens()
    expect((await handleMcp(mcpPost(first.refresh_token, rpc('tools/list')))).status).toBe(401)
  })
})

describe('/api/mcp bearer auth', () => {
  it('accepts a connector token', async () => {
    const res = await handleMcp(mcpPost(await getAccessToken(), rpc('tools/list')))
    expect(res.status).toBe(200)
    const body = await res.json()
    const tools = body.result.tools as { name: string; annotations: { readOnlyHint: boolean } }[]
    const names = tools.map((t) => t.name)
    expect(names).toEqual(expect.arrayContaining(['list_papers', 'get_paper', 'get_content', 'view_photo', 'add_box', 'plan_paper', 'export_pdf']))
    // Only tools that never change a paper are read-only, so Claude's clients ask before the rest.
    expect(tools.filter((t) => t.annotations.readOnlyHint).map((t) => t.name).sort()).toEqual(['get_content', 'get_paper', 'list_papers', 'polish_page', 'view_photo'])
    // Kept manual: publishing, deleting a paper, AI Settings and keys. Photo upload is only the one-time-link tool.
    expect(names.filter((n) => /publish|share|delete_paper|setting|key|upload/.test(n))).toEqual(['create_photo_upload'])
  })
  it('refuses an editor session cookie value, a garbage token and an authorization code', async () => {
    const editor = await createSessionToken(baseEnv.SESSION_SECRET)
    const code = await signIn(pkce().challenge)
    for (const token of [editor, 'not-a-token', code]) {
      expect((await handleMcp(mcpPost(token, rpc('tools/list')))).status).toBe(401)
    }
  })
  it('does not let a connector token act as an editor session', async () => {
    const token = await getAccessToken()
    expect(await verifySessionToken(token, baseEnv.SESSION_SECRET)).toBe(false)
    expect(await verifySessionToken(token, baseEnv.MCP_TOKEN_SECRET)).toBe(false)
  })
  it('refuses a token minted for a different MCP URL', async () => {
    const token = await getAccessToken()
    fake.env = { ...baseEnv, PUBLIC_URL: 'https://other.example' }
    expect((await handleMcp(mcpPost(token, rpc('tools/list')))).status).toBe(401)
  })
})
