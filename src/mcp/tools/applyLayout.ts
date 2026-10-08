import { z } from 'zod'
import { createContent } from '@/data/contentRepo'
import { getTemplate, placeTemplate, seedInput, TEMPLATES } from '@/domain/templates'
import { defineTool, ToolError } from './define'
import { editPaper, pageAt, pageIndexArg, paperIdArg, type Created } from './paperOps'

const list = TEMPLATES.map((t) => `${t.id} (${t.description})`).join('; ')

/**
 * Same steps as the editor's "use layout": create the seeded content, place the template, save.
 * Not `applyTemplateOnServer`, which saves without the revision check.
 */
export const applyLayoutTool = defineTool({
  name: 'apply_layout',
  title: 'Use a page layout',
  description: `Lay a ready-made template out on a page. This REPLACES every box on that page with the template's boxes, and creates empty stories, ads, extras or a crossword for the boxes that need them (write into them with update_article and the other content tools; find their ids with get_content). Templates: ${list}.`,
  inputSchema: { paperId: paperIdArg, pageIndex: pageIndexArg, templateId: z.enum(TEMPLATES.map((t) => t.id) as [string, ...string[]]) },
  readOnly: false,
  run: ({ paperId, pageIndex, templateId }) => editPaper(paperId, async (doc) => {
    const page = pageAt(doc, pageIndex)
    const template = getTemplate(templateId)
    if (!template) throw new ToolError(`Unknown layout "${templateId}".`)
    const ids: (string | null)[] = []
    const created: Created[] = []
    for (const b of template.blocks) {
      if (!b.seed || 'text' in b.seed) { ids.push(null); continue }
      const id = (await createContent(paperId, b.seed.type, seedInput(b.seed))).id
      ids.push(id)
      created.push({ type: b.seed.type, id })
    }
    const next = placeTemplate(doc, page.id, template, ids)
    const boxes = next.pages[pageIndex].blocks.map((b) => ({
      id: b.id, kind: b.kind, content: b.content.type === 'ref' ? { contentType: b.content.contentType, contentId: b.content.contentId } : b.content.type,
    }))
    return { doc: next, result: { pageIndex, template: templateId, boxes }, created }
  }),
})
