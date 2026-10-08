import { getRevision } from '@/data/publicationRepo'
import { fail, ok } from '@/lib/apiResponse'

type Ctx = { params: Promise<{ id: string }> }

/** The saved revision only: the desk polls this to notice a paper changed elsewhere. */
export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params
  const revision = await getRevision(id)
  return revision === null ? fail('Not found.', 404) : ok({ revision }, { headers: { 'cache-control': 'no-store' } })
}
