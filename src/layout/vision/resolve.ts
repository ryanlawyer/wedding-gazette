import { decryptKey } from '@/settings/crypto'
import { getVisionConnection } from '@/settings/settingsRepo'
import { buildVisionProvider } from './build'
import { fakeVision } from './fake'
import { VisionError, type VisionProvider } from './types'

/**
 * Resolve the vision provider. Order:
 *   1. `AI_PROVIDER=fake` — the test switch, always first.
 *   2. the vision connection chosen in Settings.
 *   3. null — the route answers 503 and points to Settings.
 */
export async function getVisionProvider(): Promise<VisionProvider | null> {
  if (process.env.AI_PROVIDER === 'fake') return fakeVision
  const conn = await getVisionConnection()
  if (!conn) return null
  let apiKey: string
  try {
    apiKey = decryptKey(conn.keyCiphertext)
  } catch {
    throw new VisionError('The saved AI key could not be read. Re-enter it in Settings.')
  }
  return buildVisionProvider(conn.provider, apiKey, conn.model)
}
