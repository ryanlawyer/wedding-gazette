import { ZodError } from 'zod'
import { createContent } from '@/data/contentRepo'
import { getRevision } from '@/data/publicationRepo'
import { CREATABLE_TYPES, type CreatableType } from '@/domain/contentSchema'
import { fail, ok } from '@/lib/apiResponse'

type Ctx = { params: Promise<{ id: string; type: string }> }

export async function POST(req: Request, { params }: Ctx) {
  const { id, type } = await params
  if (!CREATABLE_TYPES.includes(type as CreatableType)) return fail(`Unknown content type "${type}".`, 400)
  if ((await getRevision(id)) === null) return fail('Not found.', 404)
  try {
    const item = await createContent(id, type as CreatableType, await req.json().catch(() => ({})))
    return ok(item, { status: 201 })
  } catch (err) {
    if (err instanceof ZodError) return fail(`Invalid ${type}: ${err.issues[0]?.path.join('.') || 'input'}`, 400)
    console.error('createContent failed', err)
    return fail('Could not create it.', 500)
  }
}
