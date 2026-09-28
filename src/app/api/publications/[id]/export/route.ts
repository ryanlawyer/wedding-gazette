import type { Prisma } from '@prisma/client'
import { createSessionToken } from '@/auth/session'
import { env } from '@/config/env'
import { listContent } from '@/data/contentRepo'
import { prisma } from '@/data/prisma'
import { getDoc } from '@/data/publicationRepo'
import { renderPdf } from '@/export/pdf'
import { preflight } from '@/export/preflight'
import { fail, ok } from '@/lib/apiResponse'
import { storage } from '@/photos/storage'

export const runtime = 'nodejs'
export const maxDuration = 300

/** Render the print PDF, store it with a snapshot of the paper, and report preflight findings. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const doc = await getDoc(id)
  if (!doc) return fail('Not found.', 404)
  try {
    const content = await listContent(id)
    const rendered = await renderPdf(id, await createSessionToken(env().SESSION_SECRET))
    const findings = preflight(doc, content, rendered.overflowCount)
    const snapshot = await prisma.publicationSnapshot.create({
      data: { publicationId: id, label: `PDF ${new Date().toISOString()}`, json: { doc, content } as unknown as Prisma.InputJsonValue },
    })
    const key = `${id}/exports/${snapshot.id}.pdf`
    await storage().put(key, rendered.pdf)
    await prisma.publicationSnapshot.update({ where: { id: snapshot.id }, data: { pdfKey: key } })
    return ok({ findings, pageCount: rendered.pageCount, pdfUrl: `/api/publications/${id}/exports/${snapshot.id}` })
  } catch (err) {
    console.error('PDF export failed', err)
    return fail('Could not make the PDF. Check the server log for details.', 500)
  }
}
