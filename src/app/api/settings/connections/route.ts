import { encryptKey, hasEncryptionKey, last4 } from '@/settings/crypto'
import { providerOffers } from '@/settings/providers'
import { createConnectionBody } from '@/settings/schemas'
import { createConnection } from '@/settings/settingsRepo'
import { fail, ok } from '@/lib/apiResponse'

const KEY_MISSING = 'Key storage is not configured. Set SETTINGS_ENCRYPTION_KEY on the server to add connections.'

export async function POST(req: Request) {
  if (!hasEncryptionKey()) return fail(KEY_MISSING, 400)
  const parsed = createConnectionBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail(`Invalid request: ${parsed.error.issues[0]?.path.join('.') || 'input'}`, 400)

  const { provider, capability, label, model, key } = parsed.data
  if (!providerOffers(provider, capability)) return fail(`${provider} does not offer that purpose.`, 400)

  const view = await createConnection({
    provider, capability, label, model, keyCiphertext: encryptKey(key), keyLast4: last4(key),
  })
  return ok(view, { status: 201 })
}
