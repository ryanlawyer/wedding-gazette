import type { TemplateBlock } from '@/domain/templates'
import { newBlock } from '@/domain/doc'
import { defaultId, type IdFn } from '@/domain/ids'
import type { Block, PublicationDoc } from '@/domain/types'

const readingOrder = <T extends { yIn: number; xIn: number }>(blocks: T[]): T[] =>
  [...blocks].sort((a, b) => a.yIn - b.yIn || a.xIn - b.xIn)

/** About one column per 2.3 in of width, the way the built-in templates set their story boxes. */
const columnsFor = (wIn: number): number => Math.min(6, Math.max(1, Math.round(wIn / 2.3)))

/**
 * Return a new doc whose page holds `arrangement`'s blocks. Each new block takes over the content and style of
 * the page's existing block of the same kind, matched in reading order (top to bottom, then left to right), and
 * keeps its id; a story's column count follows its new width. New blocks with no match start as empty
 * placeholders. One immutable step, so the editor can wrap it in a single undo.
 */
export function applyArrangement(doc: PublicationDoc, pageId: string, arrangement: TemplateBlock[], id: IdFn = defaultId): PublicationDoc {
  return {
    ...doc,
    pages: doc.pages.map((p) => {
      if (p.id !== pageId) return p
      const old = readingOrder(p.blocks)
      const blocks = readingOrder(arrangement).map((tb, i): Block => {
        const match = old.find((o) => o.kind === tb.kind)
        if (match) old.splice(old.indexOf(match), 1)
        const style = { ...(match?.style ?? {}) }
        if (tb.kind === 'story') style.columns = columnsFor(tb.wIn)
        return newBlock(tb.kind, {
          xIn: tb.xIn, yIn: tb.yIn, wIn: tb.wIn, hIn: tb.hIn, z: i + 1, style,
          ...(match ? { content: match.content } : {}),
        }, match ? () => match.id : id)
      })
      return { ...p, blocks }
    }),
  }
}
