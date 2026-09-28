import { prisma } from '@/data/prisma'
import { storage } from '@/photos/storage'

export const runtime = 'nodejs'

export async function GET(_req: Request, { params }: { params: Promise<{ id: string; snapshotId: string }> }) {
  const { id, snapshotId } = await params
  const snap = await prisma.publicationSnapshot.findFirst({ where: { id: snapshotId, publicationId: id }, include: { publication: { select: { slug: true } } } })
  if (!snap?.pdfKey) return new Response('Not found', { status: 404 })
  try {
    const pdf = await storage().get(snap.pdfKey)
    return new Response(new Uint8Array(pdf), {
      headers: { 'content-type': 'application/pdf', 'content-disposition': `attachment; filename="${snap.publication.slug}.pdf"` },
    })
  } catch {
    return new Response('Not found', { status: 404 })
  }
}
