import { z } from 'zod'
import { createPublication, listPublications } from '@/data/publicationRepo'
import { fail, ok } from '@/lib/apiResponse'

const createSchema = z.object({
  title: z.string().trim().min(1).max(120),
  mastheadText: z.string().trim().max(120).optional(),
})

export async function GET() {
  return ok(await listPublications())
}

export async function POST(req: Request) {
  const parsed = createSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail('Title is required (1–120 characters).', 400)
  try {
    return ok(await createPublication(parsed.data), { status: 201 })
  } catch (err) {
    console.error('createPublication failed', err)
    return fail('Could not create the paper.', 500)
  }
}
