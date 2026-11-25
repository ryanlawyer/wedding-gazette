// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { isPublicPath } from './publicPaths'

describe('isPublicPath', () => {
  it('opens login, the login API, and the reader; guards everything else', () => {
    expect(isPublicPath('/login')).toBe(true)
    expect(isPublicPath('/api/auth/login')).toBe(true)
    expect(isPublicPath('/read/abc')).toBe(true)
    expect(isPublicPath('/read')).toBe(true)
    expect(isPublicPath('/readme')).toBe(false)
    expect(isPublicPath('/editor')).toBe(false)
    expect(isPublicPath('/api/publications')).toBe(false)
    expect(isPublicPath('/print/abc')).toBe(false)
    expect(isPublicPath('/')).toBe(false)
  })
  it('opens the connector routes, which enforce their own auth', () => {
    for (const path of ['/api/mcp', '/oauth/authorize', '/oauth/token', '/.well-known/oauth-protected-resource', '/.well-known/oauth-authorization-server', '/api/mcp/photo-upload']) {
      expect(isPublicPath(path)).toBe(true)
    }
    for (const path of ['/api/mcp/extra', '/api/mcp/photo-upload/x', '/api/mcpx', '/oauthx', '/.well-known/other']) expect(isPublicPath(path)).toBe(false)
  })
})
