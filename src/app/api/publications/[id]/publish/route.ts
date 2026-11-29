import { z } from 'zod'
import { getPublishedAt, setPublished } from '@/data/publicationRepo'
import { fail, ok } from '@/lib/apiResponse'

type Ctx = { params: Promise<{ id: string }> }

const bodySchema = z.object({ published: z.boolean() })

const state = (publishedAt: Date | null) =>
  ok({ publishedAt: publishedAt ? publishedAt.toISOString() : null }, { headers: { 'cache-control': 'no-store' } })

/** Whether the web edition is public, and since when. Editor only: the middleware requires a session here. */
export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params
  const publishedAt = await getPublishedAt(id)
  return publishedAt === undefined ? fail('Not found.', 404) : state(publishedAt)
}

/** Publish the web edition now (`{ published: true }`) or make it private again (`{ published: false }`). */
export async function PUT(req: Request, { params }: Ctx) {
  const { id } = await params
  const parsed = bodySchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail('Send { "published": true } or { "published": false }.', 400)
  try {
    const publishedAt = await setPublished(id, parsed.data.published)
    return publishedAt === undefined ? fail('Not found.', 404) : state(publishedAt)
  } catch (err) {
    console.error('setPublished failed', err)
    return fail('Could not change the web edition.', 500)
  }
}
