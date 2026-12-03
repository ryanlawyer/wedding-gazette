import { z } from 'zod'
import { createPrintToken } from '@/auth/session'
import { env } from '@/config/env'
import { listContent } from '@/data/contentRepo'
import { getDoc } from '@/data/publicationRepo'
import { renderPdf } from '@/export/pdf'
import { PRINT_FORMATS } from '@/export/printFormat'
import { preflight } from '@/export/preflight'
import { saveExport } from '@/export/saveExport'
import { fail, ok } from '@/lib/apiResponse'

export const runtime = 'nodejs'
export const maxDuration = 300

/** An empty body means the normal press PDF; `{ "format": "vendor" }` asks for the MakeMyNewspaper PDF. */
const bodySchema = z.object({ format: z.enum(PRINT_FORMATS).default('press') }).strict()

async function readBody(req: Request): Promise<unknown> {
  const text = await req.text().catch(() => '')
  if (!text.trim()) return {}
  try { return JSON.parse(text) } catch { return null }
}

/** Render the print PDF, store it with a snapshot of the paper, and report preflight findings. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const parsed = bodySchema.safeParse(await readBody(req))
  if (!parsed.success) return fail('Unknown export format. Use "press" or "vendor".', 400)
  const { format } = parsed.data
  const doc = await getDoc(id)
  if (!doc) return fail('Not found.', 404)
  try {
    const content = await listContent(id)
    const rendered = await renderPdf(id, await createPrintToken(env().SESSION_SECRET), format)
    const findings = preflight(doc, content, rendered.overflowCount)
    const snapshotId = await saveExport(id, { doc, content }, rendered.pdf)
    return ok({ findings, format, pageCount: rendered.pageCount, pdfUrl: `/api/publications/${id}/exports/${snapshotId}` })
  } catch (err) {
    console.error('PDF export failed', err)
    return fail('Could not make the PDF. Check the server log for details.', 500)
  }
}
