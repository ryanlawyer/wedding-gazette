import { hasEncryptionKey } from '@/settings/crypto'
import { getSettings, listConnections } from '@/settings/settingsRepo'
import { ok } from '@/lib/apiResponse'

/** Everything the Settings page needs in one read. Never includes a key. */
export async function GET() {
  const [connections, settings] = await Promise.all([listConnections(), getSettings()])
  return ok({ connections, settings, hasEncryptionKey: hasEncryptionKey() })
}
