import type { Block, PublicationDoc } from '@/domain/types'
import { FONT_KEY, type PolishIssue } from './validate'

/**
 * Return a new doc with the issues' move, resize, fontSize and swap fixes applied to one page. Trims are text
 * rewrites and are not handled here. Only the named blocks change, so the whole set is one immutable step the
 * editor can wrap in a single undo.
 */
export function applyPolish(doc: PublicationDoc, pageId: string, issues: PolishIssue[]): PublicationDoc {
  return {
    ...doc,
    pages: doc.pages.map((p) => {
      if (p.id !== pageId) return p
      const blocks = issues.reduce((bs, issue) => applyOne(bs, issue), p.blocks)
      return blocks === p.blocks ? p : { ...p, blocks }
    }),
  }
}

function applyOne(blocks: Block[], { blockId, fix }: PolishIssue): Block[] {
  switch (fix.kind) {
    case 'move': return blocks.map((b) => (b.id === blockId ? { ...b, xIn: fix.xIn, yIn: fix.yIn } : b))
    case 'resize': return blocks.map((b) => (b.id === blockId ? { ...b, wIn: fix.wIn, hIn: fix.hIn } : b))
    case 'fontSize': return blocks.map((b) => {
      const key = FONT_KEY[b.kind]
      return b.id === blockId && key ? { ...b, style: { ...b.style, [key]: fix.sizePt } } : b
    })
    case 'swap': {
      const a = blocks.find((b) => b.id === blockId)
      const other = blocks.find((b) => b.id === fix.targetBlockId)
      if (!a || !other) return blocks
      return blocks.map((b) => (b.id === a.id ? { ...b, content: other.content } : b.id === other.id ? { ...b, content: a.content } : b))
    }
    case 'trim': return blocks
  }
}
