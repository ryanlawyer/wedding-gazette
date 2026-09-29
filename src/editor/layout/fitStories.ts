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
 * button. A failed rewrite leaves that story as it was.
 */
export async function fitStories(blockIds: string[]): Promise<void> {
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
      useContentStore.getState().patch('article', article.id, {
        ...d, aiTranscript: [...current.aiTranscript, entry('user', 'notes', 'fit the space exactly'), entry('assistant', 'rewrite', `${d.headline}\n\n${d.body}`)].slice(-200),
      })
    } catch { /* leave the story as it was */ }
  }
}
