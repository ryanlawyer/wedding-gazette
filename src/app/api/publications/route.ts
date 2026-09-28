import { z } from 'zod'
import { createPublication, listPublications } from '@/data/publicationRepo'
import { applyTemplateOnServer } from '@/data/templateRepo'
import { ERA_PRESETS } from '@/domain/types'
import { fail, ok } from '@/lib/apiResponse'

const createSchema = z.object({
  title: z.string().trim().min(1).max(120),
  mastheadText: z.string().trim().max(120).optional(),
  brief: z.record(z.string(), z.string().max(2_000)).optional(),
  preset: z.enum(ERA_PRESETS).optional(),
  frontPage: z.boolean().optional(),
})

export async function GET() {
  return ok(await listPublications())
}

export async function POST(req: Request) {
  const parsed = createSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail('Title is required (1–120 characters).', 400)
  try {
    const { frontPage, ...input } = parsed.data
    const doc = await createPublication(input)
    return ok(frontPage ? await applyTemplateOnServer(doc, 'front-page') : doc, { status: 201 })
  } catch (err) {
    console.error('createPublication failed', err)
    return fail('Could not create the paper.', 500)
  }
}
