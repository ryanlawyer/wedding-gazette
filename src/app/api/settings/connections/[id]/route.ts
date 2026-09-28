import { encryptKey, hasEncryptionKey, last4 } from '@/settings/crypto'
import { updateConnectionBody } from '@/settings/schemas'
import { deleteConnection, updateConnection, type UpdateConnectionInput } from '@/settings/settingsRepo'
import { fail, ok } from '@/lib/apiResponse'

const KEY_MISSING = 'Key storage is not configured. Set SETTINGS_ENCRYPTION_KEY on the server to change a key.'

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const parsed = updateConnectionBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail(`Invalid request: ${parsed.error.issues[0]?.path.join('.') || 'input'}`, 400)

  const patch: UpdateConnectionInput = {}
  if (parsed.data.label !== undefined) patch.label = parsed.data.label
  if (parsed.data.model !== undefined) patch.model = parsed.data.model
  if (parsed.data.key !== undefined) {
    if (!hasEncryptionKey()) return fail(KEY_MISSING, 400)
    patch.keyCiphertext = encryptKey(parsed.data.key)
    patch.keyLast4 = last4(parsed.data.key)
  }

  const view = await updateConnection(id, patch)
  if (!view) return fail('Connection not found.', 404)
  return ok(view)
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const deleted = await deleteConnection(id)
  if (!deleted) return fail('Connection not found.', 404)
  return ok({ deleted: true })
}
