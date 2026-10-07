import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { connectorConfig, connectorUnavailable, metadataUrl, NO_STORE, type ConnectorConfig } from './config'
import { createMcpServer } from './server'
import { verifyAccessToken } from './tokens'

/** 401 that tells Claude where to start the OAuth flow (RFC 9728). */
const unauthorized = (c: ConnectorConfig): Response =>
  Response.json({ error: 'unauthorized' }, {
    status: 401,
    headers: { ...NO_STORE, 'WWW-Authenticate': `Bearer resource_metadata="${metadataUrl(c)}"` },
  })

async function hasValidToken(req: Request, c: ConnectorConfig): Promise<boolean> {
  const match = /^Bearer (\S+)$/i.exec(req.headers.get('authorization') ?? '')
  return match ? verifyAccessToken(c, match[1]) : false
}

/** POST /api/mcp: Streamable HTTP, stateless, plain JSON responses. Only an MCP access token gets in. */
export async function handleMcp(req: Request): Promise<Response> {
  const c = connectorConfig(req)
  if (!c) return connectorUnavailable()
  if (!(await hasValidToken(req, c))) return unauthorized(c)
  if (req.method !== 'POST') {
    return Response.json({ error: 'Use POST.' }, { status: 405, headers: { Allow: 'POST', ...NO_STORE } })
  }

  const server = createMcpServer()
  const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true })
  try {
    await server.connect(transport)
    return await transport.handleRequest(req)
  } finally {
    await transport.close()
    await server.close()
  }
}
