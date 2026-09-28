import { getTemplate, placeTemplate, seedInput } from '@/domain/templates'
import type { PublicationDoc } from '@/domain/types'
import { createContent } from './contentRepo'
import { saveDoc } from './publicationRepo'

/** Server-side version of "use layout on this page": creates the content, then saves the placed layout. */
export async function applyTemplateOnServer(doc: PublicationDoc, templateId: string, pageIndex = 0): Promise<PublicationDoc> {
  const template = getTemplate(templateId)
  const page = doc.pages[pageIndex]
  if (!template || !page) return doc
  const ids: (string | null)[] = []
  for (const b of template.blocks) {
    if (!b.seed || 'text' in b.seed) { ids.push(null); continue }
    ids.push((await createContent(doc.id, b.seed.type, seedInput(b.seed))).id)
  }
  const placed = placeTemplate(doc, page.id, template, ids)
  await saveDoc(placed)
  return placed
}
