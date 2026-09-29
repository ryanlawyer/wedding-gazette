import { decryptKey } from '@/settings/crypto'
import { providerLimiter, testConnection } from '@/settings/providerClient'
import type { Capability, Provider } from '@/settings/providers'
import { testBody } from '@/settings/schemas'
import { getConnectionRow } from '@/settings/settingsRepo'
import { fail, ok } from '@/lib/apiResponse'
import { clientIp } from '@/lib/clientIp'

export async function POST(req: Request) {
  if (!providerLimiter.hit(clientIp(req)).allowed) return fail('Too many requests. Wait a minute and try again.', 429)

  const parsed = testBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail(`Invalid request: ${parsed.error.issues[0]?.path.join('.') || 'input'}`, 400)

  const row = await getConnectionRow(parsed.data.connectionId)
  if (!row) return fail('Connection not found.', 404)

  let apiKey: string
  try {
    apiKey = decryptKey(row.keyCiphertext)
  } catch {
    return fail('The saved key could not be read. Re-enter it in Settings.', 400)
  }

  const capability = (row.capabilities[0] as Capability | undefined) ?? 'text'
  const result = await testConnection({ provider: row.provider as Provider, capability, model: row.model, apiKey })
  if (result.ok) return ok({ ok: true })
  // Provider, capability, model and status only: no key, no provider body, no raw error message.
  console.error('[settings-test] failed', JSON.stringify({ provider: row.provider, capability, model: row.model, status: result.status }))
  return fail(result.error, 502)
}
