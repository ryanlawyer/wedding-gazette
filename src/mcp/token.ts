import { CLIENT_ID, connectorConfig, connectorUnavailable, NO_STORE, type ConnectorConfig } from './config'
import { readForm } from './form'
import {
  ACCESS_TOKEN_TTL_SECONDS, consumeCode, issueAccessToken, issueRefreshToken, pkceMatches, readAuthCode, readRefreshToken,
  signInTooOld,
} from './tokens'

const VERIFIER = /^[A-Za-z0-9\-._~]{43,128}$/

/** RFC 6749 section 5.2 error. */
const oauthError = (error: string, description: string): Response =>
  Response.json({ error, error_description: description }, { status: 400, headers: NO_STORE })

/**
 * A 24-hour access token plus a fresh refresh token (both grants answer the same way). The refresh token
 * lasts 30 days, but never past 90 days after `signedInAt` (seconds), the passphrase sign-in.
 */
const tokenResponse = async (c: ConnectorConfig, clientId: string, signedInAt: number): Promise<Response> =>
  Response.json(
    {
      access_token: await issueAccessToken(c), token_type: 'Bearer', expires_in: ACCESS_TOKEN_TTL_SECONDS,
      refresh_token: await issueRefreshToken(c, clientId, signedInAt),
    },
    { headers: NO_STORE },
  )

/** grant_type=authorization_code: a one-time code plus the PKCE verifier. */
async function codeGrant(c: ConnectorConfig, form: Map<string, string>): Promise<Response> {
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
  return tokenResponse(c, clientId, Math.floor(Date.now() / 1000))
}

/** grant_type=refresh_token: a refresh token for this client buys a new access token and a new refresh token. */
async function refreshGrant(c: ConnectorConfig, form: Map<string, string>): Promise<Response> {
  const token = form.get('refresh_token')
  const clientId = form.get('client_id')
  if (!token || !clientId) return oauthError('invalid_request', 'refresh_token and client_id are required.')
  if (clientId !== CLIENT_ID) return oauthError('invalid_client', 'Unknown client.')
  const grant = await readRefreshToken(c, token)
  if (!grant || grant.clientId !== clientId) return oauthError('invalid_grant', 'The refresh token is invalid or expired.')
  if (signInTooOld(grant.signedInAt)) {
    return oauthError('invalid_grant', 'Sign in again: the connector sign-in is older than 90 days.')
  }
  // The sign-in time is copied, never reset, so the chain ends 90 days after the passphrase was entered.
  return tokenResponse(c, clientId, grant.signedInAt)
}

/** POST /oauth/token: the authorization_code and refresh_token grants. */
export async function tokenEndpoint(req: Request): Promise<Response> {
  const c = connectorConfig(req)
  if (!c) return connectorUnavailable()
  const body = await readForm(req)
  if (!body.ok) {
    return oauthError('invalid_request', body.reason === 'size' ? 'Request too large.' : 'Send application/x-www-form-urlencoded.')
  }
  const entries = [...body.form]
  if (new Set(entries.map(([k]) => k)).size !== entries.length) return oauthError('invalid_request', 'A parameter was repeated.')
  const form = new Map(entries)

  const grantType = form.get('grant_type')
  if (!grantType) return oauthError('invalid_request', 'grant_type is required.')
  if (grantType === 'authorization_code') return codeGrant(c, form)
  if (grantType === 'refresh_token') return refreshGrant(c, form)
  return oauthError('unsupported_grant_type', 'Only authorization_code and refresh_token are supported.')
}
