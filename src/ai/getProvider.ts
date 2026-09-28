import { decryptKey } from '@/settings/crypto'
import { getWritingConnection } from '@/settings/settingsRepo'
import { ClaudeProvider, claudeFromConnection } from './claudeProvider'
import { fakeProvider } from './fakeProvider'
import { WritingError, type WritingProvider } from './provider'

let envClaude: ClaudeProvider | null = null

/**
 * Resolve the writing provider (ruling D-W1-1 §7). Order:
 *   1. `AI_PROVIDER=fake` — the test switch, always first.
 *   2. the writing connection chosen in Settings.
 *   3. `ANTHROPIC_API_KEY` from the environment (unchanged fallback).
 *   4. null — AI writing is off.
 * A connection whose provider has no writing implementation yet, or whose key cannot be
 * decrypted, throws a `WritingError` the route surfaces with a plain message.
 */
export async function getProvider(): Promise<WritingProvider | null> {
  if (process.env.AI_PROVIDER === 'fake') return fakeProvider

  const conn = await getWritingConnection()
  if (conn) {
    if (conn.provider !== 'anthropic') {
      throw new WritingError('This writing connection uses a provider that is not available yet. Choose a Claude connection in Settings.')
    }
    let apiKey: string
    try {
      apiKey = decryptKey(conn.keyCiphertext)
    } catch {
      throw new WritingError('The saved AI key could not be read. Re-enter it in Settings.')
    }
    return claudeFromConnection(apiKey, conn.model)
  }

  if (!process.env.ANTHROPIC_API_KEY) return null
  envClaude ??= new ClaudeProvider()
  return envClaude
}
