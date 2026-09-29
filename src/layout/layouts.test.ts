import { beforeEach, describe, expect, it } from 'vitest'
import { createDoc, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import type { Block, PublicationDoc } from '@/domain/types'
import { useEditorStore } from '@/editor/store'
import { applyLayoutToPage } from '@/editor/layout/layoutActions'
import { applyArrangement } from './applyArrangement'
import { fakeLayouts } from './fakeLayouts'
import { validateArrangements } from './layoutsValidator'
import { layoutsPrompt } from './prompts'
import type { GenerateResult } from './schemas'

const block = (id: string, kind: Block['kind'], xIn: number, yIn: number, wIn: number, hIn: number, extra: Partial<Block> = {}): Block =>
  ({ ...newBlock(kind), id, xIn, yIn, wIn, hIn, ...extra })

// A page holding two stories (one with an article, one with a kicker style) and a photo.
const lower = block('lower', 'story', 0.5, 8, 4, 4, { content: { type: 'ref', contentType: 'article', contentId: 'a2' }, style: { kicker: 'Second' } })
const upper = block('upper', 'story', 0.5, 0.5, 4, 4, { content: { type: 'ref', contentType: 'article', contentId: 'a1' } })
const photo = block('photo', 'photo', 5, 0.5, 4, 4, { content: { type: 'ref', contentType: 'photo', contentId: 'p1' } })

function docWith(blocks: Block[]): PublicationDoc {
  const doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
  return { ...doc, pages: doc.pages.map((p, i) => (i === 0 ? { ...p, blocks } : p)) }
}

const b = (kind: string, xIn: number, yIn: number, wIn: number, hIn: number) => ({ kind, xIn, yIn, wIn, hIn })
const good = [b('story', 0.5, 0.5, 5, 6), b('story', 6, 0.5, 4.5, 6), b('photo', 0.5, 7, 10, 5)]

describe('layout validator', () => {
  const doc = docWith([upper, lower, photo])
  const page = doc.pages[0]

  it('snaps to the grid and drops overlapping, out-of-safe-area, and missing-kind arrangements', () => {
    const proposal: GenerateResult = { layouts: [
      { blocks: [b('story', 0.52, 0.49, 5.03, 6), b('story', 6, 0.5, 4.5, 6), b('photo', 0.5, 7, 10, 5)] }, // good after snapping
      { blocks: [b('story', 0.5, 0.5, 5, 6), b('story', 4, 0.5, 5, 6), b('photo', 0.5, 7, 10, 5)] }, // two stories overlap
      { blocks: [b('story', 0.5, 0.5, 5, 6), b('story', 6, 0.5, 4.5, 6), b('photo', 0.5, 7, 10.5, 5)] }, // photo runs past the safe area
      { blocks: [b('story', 0.5, 0.5, 5, 6), b('photo', 0.5, 7, 10, 5)] }, // only one story; the page has two
      { blocks: good }, // good
    ] }
    const { layouts, dropped } = validateArrangements(doc, page, proposal)
    expect(layouts).toHaveLength(2)
    expect(layouts[0][0]).toMatchObject({ kind: 'story', xIn: 0.5, yIn: 0.5, wIn: 5 })
    expect(layouts[1]).toEqual(good.map((x) => ({ ...x })))
    expect(dropped).toBe(3)
  })

  it('accepts the fake provider for any page, so the e2e always has arrangements', () => {
    const req = { era: 'tabloid-1970' as const, pageWidthIn: 11, pageHeightIn: 17, safeIn: 0.375, kinds: page.blocks.map((x) => x.kind) }
    expect(validateArrangements(doc, page, fakeLayouts(req)).layouts).toHaveLength(3)
  })

  it('the prompt carries the page size, the era pitch and column count, and the kinds on the page', () => {
    const text = layoutsPrompt({ era: 'broadsheet-1920', pageWidthIn: 11, pageHeightIn: 17, safeIn: 0.375, kinds: ['story', 'story', 'photo'] })
    expect(text).toContain('11 x 17 in')
    expect(text).toContain('six tight columns')
    expect(text).toContain('6 equal columns')
    expect(text).toContain('2 x story, 1 x photo')
  })
})

describe('applying a generated layout is one undo step', () => {
  it('refuses an arrangement the page no longer fits, and applies nothing', () => {
    const before = docWith([upper, photo])
    useEditorStore.getState().load(before)
    const twoStories = [b('story', 0.5, 0.5, 5, 6), b('story', 6, 0.5, 4.5, 6), b('photo', 0.5, 7, 10, 5)].map((x) => ({ ...x, kind: x.kind as Block['kind'] }))
    useEditorStore.getState().apply((d) => ({ ...d, pages: d.pages.map((p, i) => (i === 0 ? { ...p, blocks: [...p.blocks, block('third', 'story', 0.5, 13, 4, 3), block('fourth', 'story', 5, 13, 4, 3)] } : p)) }))
    expect(applyLayoutToPage(before.pages[0].id, twoStories)).toBe(false) // the page now holds 3 stories
    expect(useEditorStore.getState().past).toHaveLength(1)
  })

  beforeEach(() => useEditorStore.getState().load(docWith([])))

  it('carries content over by kind in reading order, keeps ids, and undo restores the page', () => {
    const before = docWith([lower, photo, upper]) // stored out of reading order on purpose
    useEditorStore.getState().load(before)
    // The new layout puts the wide story below the photo, and adds a headline the page never had.
    const arrangement = [
      { kind: 'headline' as const, xIn: 0.5, yIn: 0.5, wIn: 10, hIn: 1 },
      { kind: 'photo' as const, xIn: 0.5, yIn: 2, wIn: 10, hIn: 5 },
      { kind: 'story' as const, xIn: 0.5, yIn: 7.5, wIn: 4.5, hIn: 5 },
      { kind: 'story' as const, xIn: 5.5, yIn: 7.5, wIn: 4.5, hIn: 5 },
    ]
    useEditorStore.getState().apply((d) => applyArrangement(d, before.pages[0].id, arrangement))
    const s = useEditorStore.getState()
    expect(s.past).toHaveLength(1)
    const [headline, newPhoto, storyA, storyB] = s.doc!.pages[0].blocks
    expect(headline.content.type).toBe('placeholder') // nothing to carry into a brand-new headline
    expect(newPhoto).toMatchObject({ id: 'photo', content: photo.content, wIn: 10 })
    expect(storyA).toMatchObject({ id: 'upper', content: upper.content, xIn: 0.5 }) // first story in reading order
    expect(storyB).toMatchObject({ id: 'lower', content: lower.content, style: { kicker: 'Second', columns: 2 } })
    s.undo()
    expect(useEditorStore.getState().doc).toBe(before)
  })
})
