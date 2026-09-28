'use client'

import { placeTemplate, type PageTemplate, type TemplateSeed } from '@/domain/templates'
import { useContentStore } from './contentStore'
import { useEditorStore } from './store'

const seedInput = (seed: Exclude<TemplateSeed, { text: string }>): Record<string, unknown> => {
  switch (seed.type) {
    case 'article': return { sectionKind: seed.sectionKind }
    case 'ad': return { adKind: seed.adKind }
    case 'extra': return { extraKind: seed.extraKind, data: { title: seed.title, items: [] } }
    case 'crossword': return {}
  }
}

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
