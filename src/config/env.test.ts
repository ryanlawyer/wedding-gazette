// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { parseEnv } from './env'

const good = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  EDITOR_PASSPHRASE: 'correct horse battery',
  SESSION_SECRET: 'x'.repeat(32),
}

describe('parseEnv', () => {
  it('accepts a complete env and defaults NODE_ENV', () => {
    expect(parseEnv(good).NODE_ENV).toBe('development')
  })
  it('names the missing or short keys without echoing values', () => {
    expect(() => parseEnv({ ...good, SESSION_SECRET: 'short' })).toThrow(/SESSION_SECRET/)
    expect(() => parseEnv({ ...good, EDITOR_PASSPHRASE: undefined })).toThrow(/EDITOR_PASSPHRASE/)
    expect(() => parseEnv({ ...good, SESSION_SECRET: 'short' })).not.toThrow(/short/)
  })
  it('treats the connector settings as optional and blank as unset', () => {
    const e = parseEnv({ ...good, MCP_TOKEN_SECRET: '', PUBLIC_URL: '' })
    expect(e.MCP_TOKEN_SECRET).toBeUndefined()
    expect(e.PUBLIC_URL).toBeUndefined()
    expect(parseEnv({ ...good, MCP_TOKEN_SECRET: 'm'.repeat(32), PUBLIC_URL: 'https://example.com' }).PUBLIC_URL).toBe('https://example.com')
  })
  it('rejects a short MCP_TOKEN_SECRET or a bad PUBLIC_URL by name', () => {
    expect(() => parseEnv({ ...good, MCP_TOKEN_SECRET: 'short' })).toThrow(/MCP_TOKEN_SECRET/)
    expect(() => parseEnv({ ...good, PUBLIC_URL: 'not a url' })).toThrow(/PUBLIC_URL/)
    expect(() => parseEnv({ ...good, PUBLIC_URL: 'ftp://example.com' })).toThrow(/PUBLIC_URL/)
  })
})
