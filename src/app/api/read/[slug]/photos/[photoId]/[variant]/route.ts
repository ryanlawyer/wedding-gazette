import { prisma } from '@/data/prisma'
import { servePhoto } from '@/photos/serve'

export const runtime = 'nodejs'

/** Public: only photos that belong to the paper with this slug, and never the full-size original. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string; photoId: string; variant: string }> }) {
  const { slug, photoId, variant } = await params
  if (variant !== 'thumb' && variant !== 'preview') return new Response('Not found', { status: 404 })
  const pub = await prisma.publication.findUnique({ where: { slug }, select: { id: true } })
  if (!pub) return new Response('Not found', { status: 404 })
  return servePhoto(pub.id, photoId, variant)
}
