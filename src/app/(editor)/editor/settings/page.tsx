import { hasEncryptionKey } from '@/settings/crypto'
import { getSettings, listConnections } from '@/settings/settingsRepo'
import { SettingsClient } from './SettingsClient'

export const dynamic = 'force-dynamic'

export default async function SettingsPage() {
  const [connections, settings] = await Promise.all([listConnections(), getSettings()])
  return <SettingsClient initial={{ connections, settings, hasEncryptionKey: hasEncryptionKey() }} />
}
