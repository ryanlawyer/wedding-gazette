import { getDocBySlug } from '@/data/publicationRepo'
import { placedPhotoIds } from '@/reader/publicView'
import { servePhoto } from '@/photos/serve'

export const runtime = 'nodejs'

/** Public: only photos placed on a page of the paper with this slug, and never the full-size original. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string; photoId: string; variant: string }> }) {
  const { slug, photoId, variant } = await params
  if (variant !== 'thumb' && variant !== 'preview') return new Response('Not found', { status: 404 })
  const doc = await getDocBySlug(slug)
  if (!doc || !placedPhotoIds(doc).has(photoId)) return new Response('Not found', { status: 404 })
  return servePhoto(doc.id, photoId, variant)
}
