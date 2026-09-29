import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createDoc, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import type { Block, PublicationDoc } from '@/domain/types'
import { useEditorStore } from '../store'

const { fitStories } = vi.hoisted(() => ({ fitStories: vi.fn(async () => 0) }))
vi.mock('./fitStories', () => ({ fitStories, fitNote: () => '' }))

import { applySelectedPolish } from './polishActions'

const story = (id: string, yIn: number, contentId: string): Block =>
  ({ ...newBlock('story'), id, xIn: 0.5, yIn, wIn: 4, hIn: 4, content: { type: 'ref', contentType: 'article', contentId } })

function paper(): PublicationDoc {
  const doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
  return { ...doc, pages: doc.pages.map((p, i) => (i === 0 ? { ...p, blocks: [story('A', 0.5, 'a1'), story('B', 6, 'a2')] } : p)) }
}

beforeEach(() => { fitStories.mockClear(); useEditorStore.getState().load(paper()) })

describe('applying polish', () => {
  it('trims the story the issue named even when a swap in the same batch moves it to another box', async () => {
    const pageId = useEditorStore.getState().doc!.pages[0].id
    const note = await applySelectedPolish(pageId, [
      { blockId: 'A', problem: 'Swap.', fix: { kind: 'swap', targetBlockId: 'B' } },
      { blockId: 'A', problem: 'Too long.', fix: { kind: 'trim' } },
    ])
    expect(useEditorStore.getState().past).toHaveLength(1) // the swap is one undo step
    expect(fitStories).toHaveBeenCalledWith(['B']) // article a1 now lives in box B
    expect(note).toBe('Applied 2 fixes.')
  })
})
