import { ZodError } from 'zod'
import { deleteContent, updateContent } from '@/data/contentRepo'
import { contentUseMessage, findContentUse } from '@/data/contentUsage'
import { CONTENT_TYPES, type ContentType } from '@/domain/types'
import { fail, ok } from '@/lib/apiResponse'
import { storage } from '@/photos/storage'

type Ctx = { params: Promise<{ id: string; type: string; contentId: string }> }

const isType = (t: string): t is ContentType => (CONTENT_TYPES as readonly string[]).includes(t)

export async function PATCH(req: Request, { params }: Ctx) {
  const { id, type, contentId } = await params
  if (!isType(type)) return fail(`Unknown content type "${type}".`, 400)
  try {
    const item = await updateContent(id, type, contentId, await req.json().catch(() => ({})))
    return item ? ok(item) : fail('Not found.', 404)
  } catch (err) {
    if (err instanceof ZodError) return fail(`Invalid ${type}: ${err.issues[0]?.path.join('.') || 'input'}`, 400)
    console.error('updateContent failed', err)
    return fail('Could not save it.', 500)
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { id, type, contentId } = await params
  if (!isType(type)) return fail(`Unknown content type "${type}".`, 400)
  const use = await findContentUse(id, type, contentId)
  if (use) return fail(contentUseMessage(type, use), 409)
  if (!(await deleteContent(id, type, contentId))) return fail('Not found.', 404)
  if (type === 'photo') await storage().removePrefix(`${id}/${contentId}`).catch(() => undefined)
  return ok({ deleted: true })
}
