import { describe, expect, it } from 'vitest'
import { clampToPage, copyBlockToPage, copyInputFor, moveBlockToPage } from './blockTransfer'
import type { Article, Photo } from './content'
import { addBlock, createDoc, findBlock, newBlock } from './doc'
import { sequentialIds } from './ids'
import { INLINE_PHOTO_KEYS } from './inlinePhoto'

const story = () => newBlock('story', {
  xIn: 2, yIn: 3, wIn: 5, hIn: 6,
  style: { columns: 3, [INLINE_PHOTO_KEYS.photoId]: 'ph1', [INLINE_PHOTO_KEYS.side]: 'left', [INLINE_PHOTO_KEYS.width]: 67 },
  content: { type: 'ref', contentType: 'article', contentId: 'a1' },
}, () => 'story-1')

const setup = () => {
  const doc = createDoc({ slug: 'test-paper', title: 'Test Paper' }, sequentialIds())
  const [first, second] = doc.pages
  const withOther = addBlock(doc, second.id, newBlock('rule', {}, () => 'rule-1'))
  return { doc: addBlock(withOther, first.id, story()), first, second }
}

describe('copyBlockToPage', () => {
  it('puts a copy on the other page with the same geometry and style, on top, and keeps the original', () => {
    const { doc, first, second } = setup()
    const next = copyBlockToPage(doc, 'story-1', second.id, { type: 'ref', contentType: 'article', contentId: 'a2' }, () => 'copy-1')
    expect(findBlock(next, 'story-1')?.page.id).toBe(first.id)
    const copied = findBlock(next, 'copy-1')
    expect(copied?.page.id).toBe(second.id)
    expect(copied?.block).toMatchObject({ kind: 'story', xIn: 2, yIn: 3, wIn: 5, hIn: 6, z: 2 })
    expect(copied?.block.style).toEqual(story().style)
    expect(copied?.block.style).not.toBe(findBlock(next, 'story-1')?.block.style)
    expect(copied?.block.content).toEqual({ type: 'ref', contentType: 'article', contentId: 'a2' })
    expect(doc.pages[1].blocks).toHaveLength(1)
  })

  it('keeps the same content when none is given', () => {
    const { doc, second } = setup()
    const next = copyBlockToPage(doc, 'story-1', second.id, undefined, () => 'copy-1')
    expect(findBlock(next, 'copy-1')?.block.content).toEqual(story().content)
  })

  it('can copy onto the same page', () => {
    const { doc, first } = setup()
    const next = copyBlockToPage(doc, 'story-1', first.id, undefined, () => 'copy-1')
    expect(next.pages[0].blocks.map((b) => b.id)).toEqual(['story-1', 'copy-1'])
  })

  it('clamps a box that would run off the page', () => {
    const { doc, second } = setup()
    const wide = { ...doc, pageWidthIn: 6, pageHeightIn: 8 }
    const next = copyBlockToPage(wide, 'story-1', second.id, undefined, () => 'copy-1')
    expect(findBlock(next, 'copy-1')?.block).toMatchObject({ xIn: 1, yIn: 2, wIn: 5, hIn: 6 })
  })

  it('returns the same doc for an unknown box or page', () => {
    const { doc, second } = setup()
    expect(copyBlockToPage(doc, 'nope', second.id)).toBe(doc)
    expect(copyBlockToPage(doc, 'story-1', 'nope')).toBe(doc)
  })
})

describe('moveBlockToPage', () => {
  it('moves the same box and content to the other page, on top', () => {
    const { doc, first, second } = setup()
    const next = moveBlockToPage(doc, 'story-1', second.id)
    expect(next.pages.find((p) => p.id === first.id)?.blocks).toHaveLength(0)
    const moved = findBlock(next, 'story-1')
    expect(moved?.page.id).toBe(second.id)
    expect(moved?.block).toMatchObject({ xIn: 2, yIn: 3, wIn: 5, hIn: 6, z: 2, content: story().content })
    expect(findBlock(doc, 'story-1')?.page.id).toBe(first.id)
  })

  it('changes nothing for its own page or an unknown page', () => {
    const { doc, first } = setup()
    expect(moveBlockToPage(doc, 'story-1', first.id)).toBe(doc)
    expect(moveBlockToPage(doc, 'story-1', 'nope')).toBe(doc)
  })
})

describe('clampToPage', () => {
  it('shrinks a box larger than the page and pulls it inside', () => {
    const block = newBlock('photo', { xIn: -1, yIn: 20, wIn: 14, hIn: 3 })
    expect(clampToPage(block, 11, 17)).toMatchObject({ xIn: 0, yIn: 14, wIn: 11, hIn: 3 })
  })
})

describe('copyInputFor', () => {
  const article: Article = {
    id: 'a1', publicationId: 'pub', sectionKind: 'profile', headline: 'H', deck: 'D',
    byline: 'B', dateline: 'L', body: 'Body', pullQuote: 'Q', status: 'final',
    aiTranscript: [{ role: 'user', kind: 'answers', text: 't', at: 'now' }],
  }

  it('copies every article field but the ids, as new objects', () => {
    const copy = copyInputFor('article', article)
    expect(copy?.type).toBe('article')
    const { id: _id, publicationId: _p, ...fields } = article
    expect(copy?.input).toEqual(fields)
    expect(copy?.input.aiTranscript).not.toBe(article.aiTranscript)
  })

  it('shares photos instead of copying them', () => {
    expect(copyInputFor('photo', { id: 'p1' } as Photo)).toBeNull()
  })
})
