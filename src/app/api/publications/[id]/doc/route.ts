import { ConflictError, getDoc, OwnershipError, saveDoc } from '@/data/publicationRepo'
import { docSchema } from '@/domain/schema'
import { fail, ok } from '@/lib/apiResponse'

type Ctx = { params: Promise<{ id: string }> }

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params
  const doc = await getDoc(id)
  return doc ? ok(doc) : fail('Not found.', 404)
}

const baseRevision = (req: Request): number | undefined => {
  const raw = req.headers.get('x-base-revision')
  const n = raw === null ? NaN : Number(raw)
  return Number.isInteger(n) && n >= 0 ? n : undefined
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
    const revision = await saveDoc(parsed.data, baseRevision(req))
    return ok({ savedAt: new Date().toISOString(), revision })
  } catch (err) {
    if (err instanceof ConflictError) return fail(err.message, 409)
    if (err instanceof OwnershipError) return fail(err.message, 400)
    console.error('saveDoc failed', err)
    return fail('Could not save.', 500)
  }
}
