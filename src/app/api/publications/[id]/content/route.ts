import { listContent } from '@/data/contentRepo'
import { getRevision } from '@/data/publicationRepo'
import { fail, ok } from '@/lib/apiResponse'

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if ((await getRevision(id)) === null) return fail('Not found.', 404)
  return ok(await listContent(id))
}
