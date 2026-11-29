import { listContent } from '@/data/contentRepo'
import { findPublishedDoc } from '@/reader/publicPaper'
import { placedPhotoIds } from '@/reader/publicView'
import { servePhoto } from '@/photos/serve'

export const runtime = 'nodejs'

/** Public: only while the paper is published, and only photos placed on a page of the paper with this slug (incl. a placed ad's illustration), never the original. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string; photoId: string; variant: string }> }) {
  const { slug, photoId, variant } = await params
  if (variant !== 'thumb' && variant !== 'preview') return new Response('Not found', { status: 404 })
  const doc = await findPublishedDoc(slug)
  if (!doc) return new Response('Not found', { status: 404 })
  if (!placedPhotoIds(doc, await listContent(doc.id)).has(photoId)) return new Response('Not found', { status: 404 })
  const res = await servePhoto(doc.id, photoId, variant)
  // Never cached: after Unpublish, a guest's browser must ask again and get the 404.
  if (res.ok) res.headers.set('cache-control', 'no-store')
  return res
}
