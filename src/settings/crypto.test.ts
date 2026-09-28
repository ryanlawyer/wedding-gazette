// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { decryptKey, encryptKey, hasEncryptionKey, last4, SettingsKeyError } from './crypto'

const KEY = Buffer.alloc(32, 7).toString('base64')

afterEach(() => vi.unstubAllEnvs())

describe('settings crypto', () => {
  it('round-trips a key with the server key set', () => {
    vi.stubEnv('SETTINGS_ENCRYPTION_KEY', KEY)
    const secret = 'sk-test-abcd1234'
    const stored = encryptKey(secret)
    expect(stored).not.toContain(secret)
    expect(decryptKey(stored)).toBe(secret)
    expect(last4(secret)).toBe('1234')
  })

  it('uses a fresh IV each time, so ciphertexts differ', () => {
    vi.stubEnv('SETTINGS_ENCRYPTION_KEY', KEY)
    expect(encryptKey('same')).not.toBe(encryptKey('same'))
  })

  it('refuses to encrypt when the server key is missing', () => {
    vi.stubEnv('SETTINGS_ENCRYPTION_KEY', '')
    expect(hasEncryptionKey()).toBe(false)
    expect(() => encryptKey('x')).toThrow(SettingsKeyError)
  })

  it('treats a key that is not 32 bytes as absent', () => {
    vi.stubEnv('SETTINGS_ENCRYPTION_KEY', Buffer.alloc(16, 1).toString('base64'))
    expect(hasEncryptionKey()).toBe(false)
  })

  it('fails closed on non-canonical base64 (a stray character is not silently dropped)', () => {
    vi.stubEnv('SETTINGS_ENCRYPTION_KEY', `${Buffer.alloc(32, 7).toString('base64').slice(0, -1)}!`)
    expect(hasEncryptionKey()).toBe(false)
  })

  it('rejects a tampered payload', () => {
    vi.stubEnv('SETTINGS_ENCRYPTION_KEY', KEY)
    const stored = encryptKey('secret')
    const tampered = `${stored.slice(0, -4)}AAAA`
    expect(() => decryptKey(tampered)).toThrow(SettingsKeyError)
  })
})
