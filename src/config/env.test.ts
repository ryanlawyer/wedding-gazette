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
})
