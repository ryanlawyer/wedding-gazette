import type { PublicationDoc } from '@/domain/types'
import type { Assignment } from './fillValidator'

/**
 * Return a new doc with each assignment's block pointing at its content (a `ref`). Only the named blocks
 * change; geometry and every other block are untouched, so the whole set is one immutable step the editor
 * can wrap in a single undo.
 */
export function applyAssignments(doc: PublicationDoc, pageId: string, assignments: Assignment[]): PublicationDoc {
  if (assignments.length === 0) return doc
  const byBlock = new Map(assignments.map((a) => [a.blockId, a]))
  return {
    ...doc,
    pages: doc.pages.map((p) => {
      if (p.id !== pageId) return p
      return {
        ...p,
        blocks: p.blocks.map((b) => {
          const a = byBlock.get(b.id)
          return a ? { ...b, content: { type: 'ref', contentType: a.contentType, contentId: a.contentId } } : b
        }),
      }
    }),
  }
}
