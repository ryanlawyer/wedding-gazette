import { decryptKey } from '@/settings/crypto'
import { listModels } from '@/settings/models'
import { ProviderError, providerOffers } from '@/settings/providers'
import { providerLimiter } from '@/settings/providerClient'
import { modelsBody } from '@/settings/schemas'
import { getConnectionRow } from '@/settings/settingsRepo'
import { fail, ok } from '@/lib/apiResponse'
import { clientIp } from '@/lib/clientIp'

export async function POST(req: Request) {
  if (!providerLimiter.hit(clientIp(req)).allowed) return fail('Too many requests. Wait a minute and try again.', 429)

  const parsed = modelsBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail(`Invalid request: ${parsed.error.issues[0]?.path.join('.') || 'input'}`, 400)

  const { provider, capability, connectionId, key } = parsed.data
  if (!providerOffers(provider, capability)) return fail(`${provider} does not offer that purpose.`, 400)

  // A saved connection uses its stored key; an unsaved one sends the key in the body (never a URL).
  let apiKey = key
  if (connectionId) {
    const row = await getConnectionRow(connectionId)
    if (!row) return fail('Connection not found.', 404)
    try {
      apiKey = decryptKey(row.keyCiphertext)
    } catch {
      return fail('The saved key could not be read. Re-enter it in Settings.', 400)
    }
  }
  if (!apiKey) return fail('An API key is required to list models.', 400)

  try {
    return ok({ models: await listModels(provider, capability, apiKey) })
  } catch (err) {
    return fail(err instanceof ProviderError ? err.message : 'Could not fetch the model list.', 502)
  }
}
