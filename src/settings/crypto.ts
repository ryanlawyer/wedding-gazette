import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

/** AES-256-GCM. Payload layout (base64): [12-byte IV][16-byte auth tag][ciphertext]. */
const ALGO = 'aes-256-gcm'
const IV_BYTES = 12
const TAG_BYTES = 16
const KEY_BYTES = 32

/** Thrown when the server key is missing/invalid, or a stored value cannot be decrypted. */
export class SettingsKeyError extends Error {}

/** Decode base64, but only if the input is canonical base64 (Node's decoder silently drops stray characters). */
function decodeBase64Strict(value: string): Buffer | null {
  const buf = Buffer.from(value, 'base64')
  return buf.toString('base64') === value ? buf : null
}

/** The 32-byte server key, or null when `SETTINGS_ENCRYPTION_KEY` is absent or not exactly 32 bytes of canonical base64. */
export function loadEncryptionKey(): Buffer | null {
  const raw = process.env.SETTINGS_ENCRYPTION_KEY
  if (!raw) return null
  const buf = decodeBase64Strict(raw)
  return buf && buf.length === KEY_BYTES ? buf : null
}

export function hasEncryptionKey(): boolean {
  return loadEncryptionKey() !== null
}

/** Encrypt a provider API key for storage. Throws `SettingsKeyError` when the server key is not configured. */
export function encryptKey(plaintext: string): string {
  const key = loadEncryptionKey()
  if (!key) throw new SettingsKeyError('Key storage is not configured on the server.')
  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv(ALGO, key, iv)
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64')
}

/** Decrypt a stored key. Throws `SettingsKeyError` when the server key is missing or the payload is invalid/tampered. */
export function decryptKey(payload: string): string {
  const key = loadEncryptionKey()
  if (!key) throw new SettingsKeyError('Key storage is not configured on the server.')
  const buf = decodeBase64Strict(payload)
  if (!buf || buf.length <= IV_BYTES + TAG_BYTES) throw new SettingsKeyError('Stored key is unreadable.')
  const iv = buf.subarray(0, IV_BYTES)
  const tag = buf.subarray(IV_BYTES, IV_BYTES + TAG_BYTES)
  const ciphertext = buf.subarray(IV_BYTES + TAG_BYTES)
  try {
    const decipher = createDecipheriv(ALGO, key, iv)
    decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8')
  } catch {
    throw new SettingsKeyError('Stored key is unreadable.')
  }
}

/** Last four characters of a key, shown in the UI in place of the secret. */
export function last4(plaintext: string): string {
  return plaintext.slice(-4)
}
