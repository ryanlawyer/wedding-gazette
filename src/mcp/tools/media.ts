import { z } from 'zod'
import { getImageProvider } from '@/ai/images/getImageProvider'
import { saveImageAsPhoto } from '@/ai/images/save'
import { buildGeneratePrompt, IMAGE_KINDS } from '@/ai/images/styles'
import { createPrintToken } from '@/auth/session'
import { env } from '@/config/env'
import { getContentItem, listContent } from '@/data/contentRepo'
import { renderPdf } from '@/export/pdf'
import { PRINT_FORMATS } from '@/export/printFormat'
import { preflight } from '@/export/preflight'
import { saveExport } from '@/export/saveExport'
import { storage } from '@/photos/storage'
import { placedKeys } from '../projection'
import { defineTool, ToolContent, ToolError } from './define'
import { itemView, paperIdArg, requirePaper } from './paperOps'
import { guardProvider } from './providers'

export const generateImageTool = defineTool({
  name: 'generate_image',
  title: 'Draw an illustration (in-app AI)',
  description: 'Have the Gazette\'s image assistant draw a black-and-white illustration or editorial cartoon in the paper\'s era style and add it to the paper as a photo (credited "Illustration"). Describe the picture; never a real named person. It is not placed until you use place_content. Returns the new photo; view_photo shows it.',
  inputSchema: { paperId: paperIdArg, prompt: z.string().trim().min(1).max(2_000), kind: z.enum(IMAGE_KINDS) },
  readOnly: false,
  async run({ paperId, prompt, kind }) {
    const doc = await requirePaper(paperId)
    const photo = await guardProvider('generate_image', async () => {
      const provider = await getImageProvider()
      if (!provider) throw new ToolError('Image generation is not configured. The operator can add an image connection on the Gazette desk Settings page.')
      const image = await provider.generate({ prompt: buildGeneratePrompt(kind, prompt, doc.theme.preset) })
      return saveImageAsPhoto(paperId, image, { source: 'generated', prompt })
    })
    return { photo: itemView('photo', photo) }
  },
})

export const exportPdfTool = defineTool({
  name: 'export_pdf',
  title: 'Export the print PDF',
  description: 'Render the paper to the press-ready PDF, keep it with a snapshot of the paper (the desk keeps the 5 newest), and run the preflight checks. Takes up to a minute. Returns the page count, the preflight findings and the download link; the link opens in a browser signed in to the Gazette desk. format "press" (default) makes trim-plus-bleed pages; format "vendor" makes MakeMyNewspaper pages: exactly the trim size (11 x 17 in), no bleed, the page shrunk about 2.5% to sit inside a white 0.5 in margin.',
  inputSchema: { paperId: paperIdArg, format: z.enum(PRINT_FORMATS).default('press') },
  readOnly: false,
  async run({ paperId, format }) {
    const doc = await requirePaper(paperId)
    try {
      const content = await listContent(paperId)
      const rendered = await renderPdf(paperId, await createPrintToken(env().SESSION_SECRET), format)
      const findings = preflight(doc, content, rendered.overflowCount)
      const snapshotId = await saveExport(paperId, { doc, content }, rendered.pdf)
      const path = `/api/publications/${paperId}/exports/${snapshotId}`
      return { format, pageCount: rendered.pageCount, findings, pdfUrl: `${env().PUBLIC_URL?.replace(/\/$/, '') ?? ''}${path}` }
    } catch (err) {
      console.error('MCP PDF export failed', err)
      throw new ToolError('Could not make the PDF. Try again, and ask the operator to check the server log if it keeps failing.')
    }
  },
})

const VARIANT = { thumb: 'thumb', preview: 'preview' } as const

export const viewPhotoTool = defineTool({
  name: 'view_photo',
  title: 'Look at a photo',
  description: 'See a photo in the paper as an image (320 px wide by default, or size "preview" for 1600 px), together with its caption, credit, size in pixels and whether a box uses it. Use get_content to find photo ids. Only reduced copies are returned, never the original file.',
  inputSchema: { paperId: paperIdArg, photoId: z.string().min(1).max(100), size: z.enum(['thumb', 'preview']).default('thumb') },
  readOnly: true,
  async run({ paperId, photoId, size }) {
    const doc = await requirePaper(paperId)
    const photo = await getContentItem(paperId, 'photo', photoId)
    if (!photo) throw new ToolError('This paper has no photo with that id. Call get_content with type photo to see its photos.')
    const key = photo.variants[VARIANT[size]]
    if (!key) throw new ToolError('That photo has no reduced copy to show.')
    let data: Buffer
    try {
      data = await storage().get(key)
    } catch {
      throw new ToolError('The photo file could not be read.')
    }
    const info = {
      id: photo.id, caption: photo.caption, credit: photo.credit, widthPx: photo.widthPx, heightPx: photo.heightPx,
      shownSize: size, placed: placedKeys(doc).has(`photo:${photo.id}`),
    }
    return new ToolContent([
      { type: 'image', data: data.toString('base64'), mimeType: 'image/jpeg' },
      { type: 'text', text: JSON.stringify(info) },
    ])
  },
})
