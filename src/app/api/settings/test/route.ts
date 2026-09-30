import { decryptKey } from '@/settings/crypto'
import { providerLimiter, testConnection } from '@/settings/providerClient'
import type { Capability, Provider } from '@/settings/providers'
import { testBody } from '@/settings/schemas'
import { getConnectionRow } from '@/settings/settingsRepo'
import { fail, ok } from '@/lib/apiResponse'
import { clientIp } from '@/lib/clientIp'
import { logProviderFailure } from '@/lib/providerLog'

export async function POST(req: Request) {
  if (!providerLimiter.hit(clientIp(req)).allowed) return fail('Too many requests. Wait a minute and try again.', 429)

  const parsed = testBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail(`Invalid request: ${parsed.error.issues[0]?.path.join('.') || 'input'}`, 400)

  const row = await getConnectionRow(parsed.data.connectionId)
  if (!row) return fail('Connection not found.', 404)

  const capability = (row.capabilities[0] as Capability | undefined) ?? 'text'
  let apiKey: string
  try {
    apiKey = decryptKey(row.keyCiphertext)
  } catch {
    logFailure(row.provider, capability, null, { status: 'none', code: null })
    return fail('The saved key could not be read. Re-enter it in Settings.', 400)
  }

  const result = await testConnection({ provider: row.provider as Provider, capability, model: row.model, apiKey })
  if (result.ok) return ok({ ok: true })
  logFailure(row.provider, capability, row.model, result, apiKey)
  return fail(result.error, 502)
}

/**
 * One line per failed Test: provider, capability, model, status and the provider's machine code only. No
 * provider body and no raw error message. The model is free text, so it is dropped if it holds the key
 * (e.g. pasted into the wrong field); with no readable key to compare against (`model` null) it is not
 * logged at all.
 */
function logFailure(provider: string, capability: string, model: string | null, failure: { status: number | 'network' | 'none'; code: string | null }, apiKey?: string) {
  const safeModel = model === null || (apiKey && model.includes(apiKey)) ? '[redacted]' : model
  logProviderFailure('[settings-test]', failure, { provider, capability, model: safeModel })
}
