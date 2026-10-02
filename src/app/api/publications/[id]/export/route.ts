import { createPrintToken } from '@/auth/session'
import { env } from '@/config/env'
import { listContent } from '@/data/contentRepo'
import { getDoc } from '@/data/publicationRepo'
import { renderPdf } from '@/export/pdf'
import { preflight } from '@/export/preflight'
import { saveExport } from '@/export/saveExport'
import { fail, ok } from '@/lib/apiResponse'

export const runtime = 'nodejs'
export const maxDuration = 300

/** Render the print PDF, store it with a snapshot of the paper, and report preflight findings. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const doc = await getDoc(id)
  if (!doc) return fail('Not found.', 404)
  try {
    const content = await listContent(id)
    const rendered = await renderPdf(id, await createPrintToken(env().SESSION_SECRET))
    const findings = preflight(doc, content, rendered.overflowCount)
    const snapshotId = await saveExport(id, { doc, content }, rendered.pdf)
    return ok({ findings, pageCount: rendered.pageCount, pdfUrl: `/api/publications/${id}/exports/${snapshotId}` })
  } catch (err) {
    console.error('PDF export failed', err)
    return fail('Could not make the PDF. Check the server log for details.', 500)
  }
}
