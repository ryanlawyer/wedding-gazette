import { getDoc, OwnershipError, saveDoc } from '@/data/publicationRepo'
import { docSchema } from '@/domain/schema'
import { fail, ok } from '@/lib/apiResponse'

type Ctx = { params: Promise<{ id: string }> }

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params
  const doc = await getDoc(id)
  return doc ? ok(doc) : fail('Not found.', 404)
}

export async function PUT(req: Request, { params }: Ctx) {
  const { id } = await params
  const parsed = docSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return fail(`Invalid document: ${parsed.error.issues[0]?.path.join('.') || 'unknown field'}`, 400)
  }
  if (parsed.data.id !== id) return fail('Document id does not match the URL.', 400)
  if (!(await getDoc(id))) return fail('Not found.', 404)
  try {
    await saveDoc(parsed.data)
    return ok({ savedAt: new Date().toISOString() })
  } catch (err) {
    if (err instanceof OwnershipError) return fail(err.message, 400)
    console.error('saveDoc failed', err)
    return fail('Could not save.', 500)
  }
}
