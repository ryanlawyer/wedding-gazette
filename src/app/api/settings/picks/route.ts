import { PURPOSE_CAPABILITY } from '@/settings/providers'
import { picksBody } from '@/settings/schemas'
import { getConnectionRow, setPick } from '@/settings/settingsRepo'
import { fail, ok } from '@/lib/apiResponse'

export async function POST(req: Request) {
  const parsed = picksBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail(`Invalid request: ${parsed.error.issues[0]?.path.join('.') || 'input'}`, 400)

  const { purpose, connectionId } = parsed.data
  if (connectionId) {
    const row = await getConnectionRow(connectionId)
    if (!row) return fail('Connection not found.', 404)
    const needed = PURPOSE_CAPABILITY[purpose]
    if (!(row.capabilities as string[]).includes(needed)) return fail(`That connection cannot be used for ${purpose}.`, 400)
  }

  return ok(await setPick(purpose, connectionId))
}
