import { connectorConfig, connectorUnavailable, NO_STORE } from './config'

const json = (body: unknown): Response => Response.json(body, { headers: NO_STORE })

/** RFC 9728: names the MCP URL and the authorization server that guards it. */
export function protectedResourceMetadata(req: Request): Response {
  const c = connectorConfig(req)
  if (!c) return connectorUnavailable()
  return json({ resource: c.mcpUrl, authorization_servers: [c.origin], bearer_methods_supported: ['header'] })
}

/** RFC 8414. No registration_endpoint and no CIMD: the one client is entered by hand in Claude. */
export function authorizationServerMetadata(req: Request): Response {
  const c = connectorConfig(req)
  if (!c) return connectorUnavailable()
  return json({
    issuer: c.origin,
    authorization_endpoint: `${c.origin}/oauth/authorize`,
    token_endpoint: `${c.origin}/oauth/token`,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    // Listed so Claude Code asks for it and keeps the refresh token; the authorize endpoint ignores scope.
    scopes_supported: ['offline_access'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
  })
}
