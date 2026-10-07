import { checkPassphrase } from '@/auth/passphrase'
import { env } from '@/config/env'
import { clientIp } from '@/lib/clientIp'
import { authorizeLimiter } from './authLimiter'
import { errorPage, signInPage } from './authorizePage'
import { parseAuthorizeParams } from './authorizeParams'
import { connectorConfig, connectorUnavailable } from './config'
import { issueAuthCode } from './tokens'

const PAGE_HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  // The URL carries the OAuth state: don't leak it in a Referer, and don't let anyone frame the passphrase form.
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
}

const page = (html: string, status = 200, extra: Record<string, string> = {}): Response =>
  new Response(html, { status, headers: { ...PAGE_HEADERS, ...extra } })

/** GET /oauth/authorize: validate the request, then show the passphrase form. */
export function authorizeForm(req: Request): Response {
  if (!connectorConfig(req)) return connectorUnavailable()
  const { searchParams } = new URL(req.url)
  const parsed = parseAuthorizeParams((n) => searchParams.get(n))
  return parsed.ok ? page(signInPage(parsed.params)) : page(errorPage(parsed.message), 400)
}

/** POST /oauth/authorize: check the editor passphrase, then send the code back to Claude. */
export async function authorizeSubmit(req: Request): Promise<Response> {
  const c = connectorConfig(req)
  if (!c) return connectorUnavailable()
  if (!(req.headers.get('content-type') ?? '').includes('application/x-www-form-urlencoded')) {
    return page(errorPage('This sign-in link is not valid.'), 400)
  }
  const form = new URLSearchParams(await req.text())
  const parsed = parseAuthorizeParams((n) => form.get(n))
  if (!parsed.ok) return page(errorPage(parsed.message), 400)

  const key = clientIp(req)
  const { allowed, retryAfterMs } = authorizeLimiter.hit(key)
  if (!allowed) {
    return page(signInPage(parsed.params, 'Too many attempts. Try again later.'), 429, { 'Retry-After': String(Math.ceil(retryAfterMs / 1000)) })
  }
  const passphrase = form.get('passphrase') ?? ''
  if (passphrase.length > 200 || !checkPassphrase(passphrase, env().EDITOR_PASSPHRASE)) {
    return page(signInPage(parsed.params, 'Wrong passphrase.'), 401)
  }

  authorizeLimiter.reset(key)
  const code = await issueAuthCode(c, parsed.params)
  const target = new URL(parsed.params.redirectUri)
  target.searchParams.set('code', code)
  target.searchParams.set('state', parsed.params.state)
  return new Response(null, { status: 303, headers: { Location: target.toString(), 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } })
}
