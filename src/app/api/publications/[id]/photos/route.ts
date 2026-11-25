import { getRevision } from '@/data/publicationRepo'
import { fail } from '@/lib/apiResponse'
import { receivePhotoUpload } from '@/photos/upload'

export const runtime = 'nodejs'

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if ((await getRevision(id)) === null) return fail('Not found.', 404)
  return receivePhotoUpload(req, id)
}
