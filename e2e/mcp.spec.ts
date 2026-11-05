import { expect, test } from '@playwright/test'
import { createHash, randomBytes } from 'node:crypto'
import { passphrase } from './helpers'

const REDIRECT = 'https://claude.ai/api/mcp/auth_callback'

// Needs MCP_TOKEN_SECRET (32+ characters) in .env; without it the connector answers 503 and this spec skips.
test('Claude connector: discovery, passphrase sign-in, token, then list_papers', async ({ page, request }) => {
  const metaRes = await request.get('/.well-known/oauth-protected-resource')
  test.skip(metaRes.status() === 503, 'MCP_TOKEN_SECRET is not set for this server')
  const meta = await metaRes.json()
  expect(meta.resource).toMatch(/\/api\/mcp$/)

  const unauthorized = await request.post('/api/mcp', { data: { jsonrpc: '2.0', id: 1, method: 'tools/list' } })
  expect(unauthorized.status()).toBe(401)
  expect(unauthorized.headers()['www-authenticate']).toContain('resource_metadata=')

  const verifier = randomBytes(32).toString('base64url')
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  const query = new URLSearchParams({
    response_type: 'code', client_id: 'gazette-desk', redirect_uri: REDIRECT,
    code_challenge: challenge, code_challenge_method: 'S256', state: 'e2e-state',
  })

  // The page itself: it names claude.ai and asks for the passphrase.
  await page.goto(`/oauth/authorize?${query}`)
  await expect(page.getByText('claude.ai').first()).toBeVisible()
  await expect(page.getByLabel('Editor passphrase')).toBeVisible()

  // Submit without a browser so the redirect to claude.ai is read, never followed.
  const signIn = await request.post('/oauth/authorize', { form: { ...Object.fromEntries(query), passphrase: passphrase() }, maxRedirects: 0 })
  expect(signIn.status()).toBe(303)
  const back = new URL(signIn.headers().location)
  expect(`${back.origin}${back.pathname}`).toBe(REDIRECT)
  expect(back.searchParams.get('state')).toBe('e2e-state')

  const tokenRes = await request.post(meta.authorization_servers[0] + '/oauth/token', {
    form: {
      grant_type: 'authorization_code', code: back.searchParams.get('code') ?? '', redirect_uri: REDIRECT,
      client_id: 'gazette-desk', code_verifier: verifier,
    },
  })
  expect(tokenRes.status()).toBe(200)
  const first = await tokenRes.json()
  expect(first.refresh_token).toBeTruthy()

  // Trade the refresh token for a new pair, the way Claude does when the 24-hour access token runs out.
  const refreshRes = await request.post(meta.authorization_servers[0] + '/oauth/token', {
    form: { grant_type: 'refresh_token', refresh_token: first.refresh_token, client_id: 'gazette-desk' },
  })
  expect(refreshRes.status()).toBe(200)
  const { access_token: token, refresh_token: next } = await refreshRes.json()
  expect(next).toBeTruthy()

  const list = await request.post(meta.resource, {
    headers: { authorization: `Bearer ${token}`, accept: 'application/json, text/event-stream' },
    data: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'list_papers', arguments: {} } },
  })
  expect(list.status()).toBe(200)
  const body = await list.json()
  expect(Array.isArray(JSON.parse(body.result.content[0].text).papers)).toBe(true)
})
