import { resolveRef, type Article, type ContentMap } from '@/domain/content'
import type { PublicationDoc } from '@/domain/types'

/** Stories placed in the paper, in reading order (page, then top to bottom, then left to right). */
export function placedArticles(doc: PublicationDoc, content: ContentMap): { article: Article; page: number }[] {
  const seen = new Set<string>()
  const out: { article: Article; page: number }[] = []
  for (const page of doc.pages) {
    const stories = page.blocks.filter((b) => b.kind === 'story').sort((a, b) => a.yIn - b.yIn || a.xIn - b.xIn)
    for (const b of stories) {
      if (b.content.type !== 'ref' || b.content.contentType !== 'article') continue
      const a = resolveRef(content, b) as Article | undefined
      if (!a || seen.has(a.id) || (!a.headline && !a.body)) continue
      seen.add(a.id)
      out.push({ article: a, page: page.index + 1 })
    }
  }
  return out
}
