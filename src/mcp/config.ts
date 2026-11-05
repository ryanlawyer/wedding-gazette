import { env } from '@/config/env'

/** The one public OAuth client: Claude's "Use your own OAuth client" setting is told this ID. */
export const CLIENT_ID = 'gazette-desk'
/** The only redirect Claude's hosted apps (web, Desktop, mobile, Cowork) use. */
export const REDIRECT_URI = 'https://claude.ai/api/mcp/auth_callback'

/** Claude Code's local callback: plain http on localhost or 127.0.0.1, an explicit port, path /callback, nothing else. */
const LOOPBACK = /^http:\/\/(?:localhost|127\.0\.0\.1):([1-9][0-9]{3,4})\/callback$/

/** True for a Claude Code loopback redirect with a port from 1024 to 65535. */
export function isLoopbackRedirect(uri: string): boolean {
  const match = LOOPBACK.exec(uri)
  const port = match ? Number(match[1]) : NaN
  return port >= 1024 && port <= 65535
}

/** True for the exact claude.ai callback or a Claude Code loopback callback. Compared as strings, never parsed loosely. */
export const isAllowedRedirect = (uri: string): boolean => uri === REDIRECT_URI || isLoopbackRedirect(uri)

export interface ConnectorConfig {
  secret: string
  /** The issuer: scheme + host, no trailing slash. */
  origin: string
  /** The MCP endpoint; also the access token's audience and the protected resource's identifier. */
  mcpUrl: string
}

/**
 * The connector's settings, or null when it is not configured (callers answer 503).
 * The origin comes from configuration, never from the request's Host header: PUBLIC_URL, or in
 * development only, INTERNAL_URL / the request origin. Production without an https PUBLIC_URL is "not configured".
 */
export function connectorConfig(req: Request): ConnectorConfig | null {
  const e = env()
  if (!e.MCP_TOKEN_SECRET) return null
  const dev = e.NODE_ENV !== 'production'
  const base = e.PUBLIC_URL ?? (dev ? process.env.INTERNAL_URL || new URL(req.url).origin : undefined)
  if (!base) return null
  const url = new URL(base)
  // OAuth endpoints and the passphrase form must not be advertised over plain http outside development.
  if (!dev && url.protocol !== 'https:') return null
  const origin = url.origin
  return { secret: e.MCP_TOKEN_SECRET, origin, mcpUrl: `${origin}/api/mcp` }
}

export const metadataUrl = (c: ConnectorConfig): string => `${c.origin}/.well-known/oauth-protected-resource`

const NO_STORE = { 'Cache-Control': 'no-store', Pragma: 'no-cache' }

export const connectorUnavailable = (): Response =>
  Response.json({ error: 'connector not configured' }, { status: 503, headers: NO_STORE })

export { NO_STORE }
