import { CLIENT_ID, connectorConfig, connectorUnavailable, NO_STORE } from './config'
import { ACCESS_TOKEN_TTL_SECONDS, consumeCode, issueAccessToken, pkceMatches, readAuthCode } from './tokens'

const MAX_BODY = 8 * 1024
const VERIFIER = /^[A-Za-z0-9\-._~]{43,128}$/

/** RFC 6749 section 5.2 error. */
const oauthError = (error: string, description: string): Response =>
  Response.json({ error, error_description: description }, { status: 400, headers: NO_STORE })

/** POST /oauth/token: trade a one-time code plus the PKCE verifier for a 30-day access token. */
export async function tokenEndpoint(req: Request): Promise<Response> {
  const c = connectorConfig(req)
  if (!c) return connectorUnavailable()
  if (!(req.headers.get('content-type') ?? '').includes('application/x-www-form-urlencoded')) {
    return oauthError('invalid_request', 'Send application/x-www-form-urlencoded.')
  }
  const raw = await req.text()
  if (raw.length > MAX_BODY) return oauthError('invalid_request', 'Request too large.')
  const entries = [...new URLSearchParams(raw)]
  if (new Set(entries.map(([k]) => k)).size !== entries.length) return oauthError('invalid_request', 'A parameter was repeated.')
  const form = new Map(entries)

  const grantType = form.get('grant_type')
  if (!grantType) return oauthError('invalid_request', 'grant_type is required.')
  if (grantType !== 'authorization_code') return oauthError('unsupported_grant_type', 'Only authorization_code is supported.')
  const code = form.get('code')
  const redirectUri = form.get('redirect_uri')
  const clientId = form.get('client_id')
  const verifier = form.get('code_verifier')
  if (!code || !redirectUri || !clientId || !verifier) {
    return oauthError('invalid_request', 'code, redirect_uri, client_id and code_verifier are required.')
  }
  if (!VERIFIER.test(verifier)) return oauthError('invalid_request', 'code_verifier is malformed.')
  if (clientId !== CLIENT_ID) return oauthError('invalid_client', 'Unknown client.')

  const grant = await readAuthCode(c, code)
  if (!grant) return oauthError('invalid_grant', 'The code is invalid or expired.')
  // Any presentation of a valid code uses it up, so a stolen code can't be retried against PKCE.
  if (!consumeCode(grant.jti, grant.expSeconds)) return oauthError('invalid_grant', 'The code was already used.')
  if (grant.clientId !== clientId || grant.redirectUri !== redirectUri) return oauthError('invalid_grant', 'The code does not match this request.')
  if (!pkceMatches(verifier, grant.codeChallenge)) return oauthError('invalid_grant', 'PKCE verification failed.')

  return Response.json(
    { access_token: await issueAccessToken(c), token_type: 'Bearer', expires_in: ACCESS_TOKEN_TTL_SECONDS },
    { headers: NO_STORE },
  )
}
