import { CLIENT_ID, isAllowedRedirect } from './config'

export interface AuthorizeParams {
  clientId: string
  redirectUri: string
  codeChallenge: string
  state: string
}

export type ParsedAuthorize = { ok: true; params: AuthorizeParams } | { ok: false; message: string }

const CHALLENGE = /^[A-Za-z0-9_-]{43}$/
const MAX_STATE = 512
const INVALID: ParsedAuthorize = { ok: false, message: 'This sign-in link is not valid. Go back to Claude and add the connector again.' }

/**
 * Validates an authorization request. Any failure is an error page: we never redirect, because
 * redirecting to an unchecked redirect_uri is how open redirects happen.
 */
export function parseAuthorizeParams(get: (name: string) => string | null): ParsedAuthorize {
  const state = get('state')
  const codeChallenge = get('code_challenge')
  const redirectUri = get('redirect_uri')
  // A `scope` parameter (Claude Code sends offline_access) is accepted and ignored: there is one scope.
  const valid = get('client_id') === CLIENT_ID
    && redirectUri !== null && isAllowedRedirect(redirectUri)
    && get('response_type') === 'code'
    && get('code_challenge_method') === 'S256'
    && codeChallenge !== null && CHALLENGE.test(codeChallenge)
    && state !== null && state.length > 0 && state.length <= MAX_STATE
  if (!valid || redirectUri === null || codeChallenge === null || state === null) return INVALID
  return { ok: true, params: { clientId: CLIENT_ID, redirectUri, codeChallenge, state } }
}
