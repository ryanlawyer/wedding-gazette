'use client'

import { placeTemplate, seedInput, type PageTemplate } from '@/domain/templates'
import { useContentStore } from './contentStore'
import { useEditorStore } from './store'

/** Create the template's content, then replace the current page's blocks (undoable). */
export async function applyTemplateToCurrentPage(template: PageTemplate): Promise<void> {
  const { currentPageId, apply } = useEditorStore.getState()
  if (!currentPageId) return
  const create = useContentStore.getState().create
  const ids = await Promise.all(template.blocks.map(async (b) => {
    if (!b.seed || 'text' in b.seed) return null
    const item = await create(b.seed.type, seedInput(b.seed))
    return item.id
  }))
  apply((d) => placeTemplate(d, currentPageId, template, ids))
}
