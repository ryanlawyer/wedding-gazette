'use client'

import type { DraftResult } from '@/ai/schemas'
import type { Article } from '@/domain/content'
import { callAi, entry } from '../assistant/aiClient'
import { wordsThatFit } from '../assistant/fit'
import { useContentStore } from '../contentStore'
import { useEditorStore } from '../store'

const wordCount = (text: string): number => text.split(/\s+/).filter(Boolean).length

/**
 * Run the story assistant's "Fit the box" rewrite on each listed story block whose article is longer than
 * the box holds. It changes text, not layout, so it sits outside the layout's undo step, like the Fit
 * button. A failed rewrite leaves that story as it was; returns how many failed.
 */
export async function fitStories(blockIds: string[]): Promise<number> {
  let failed = 0
  for (const blockId of blockIds) {
    const doc = useEditorStore.getState().doc
    const block = doc?.pages.flatMap((p) => p.blocks).find((b) => b.id === blockId)
    if (!doc || !block || block.content.type !== 'ref' || block.content.contentType !== 'article') continue
    const article: Article | undefined = useContentStore.getState().content.articles[block.content.contentId]
    const target = wordsThatFit(block)
    if (!article || !article.body || wordCount(article.body) <= target) continue
    try {
      const { headline, deck, byline, dateline, body, pullQuote } = article
      const d = await callAi<DraftResult>('rewrite', {
        sectionKind: article.sectionKind, brief: doc.brief, current: { headline, deck, byline, dateline, body, pullQuote },
        instruction: 'fit the space exactly', targetWords: target,
      })
      const current = useContentStore.getState().content.articles[article.id]
      if (!current || current.body !== article.body) continue // the editor changed it meanwhile; keep their text
      const still = useEditorStore.getState().doc?.pages.flatMap((p) => p.blocks).find((b) => b.id === blockId)
      if (still?.content.type !== 'ref' || still.content.contentId !== article.id) continue // the box holds another story now
      useContentStore.getState().patch('article', article.id, {
        ...d, aiTranscript: [...current.aiTranscript, entry('user', 'notes', 'fit the space exactly'), entry('assistant', 'rewrite', `${d.headline}\n\n${d.body}`)].slice(-200),
      })
    } catch { failed += 1 /* leave the story as it was */ }
  }
  return failed
}

/** One-line note for stories the fit pass could not shorten, or an empty string. */
export const fitNote = (failed: number): string =>
  failed > 0 ? `${failed} ${failed === 1 ? "story couldn't" : "stories couldn't"} be shortened to fit. Use Fit the box on ${failed === 1 ? 'it' : 'them'}.` : ''
