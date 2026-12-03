import { describe, expect, it } from 'vitest'
import type { Block, Page, PublicationDoc } from '@/domain/types'
import { alignColumns, clusterLines } from './align'
import { describeChanges, onlyLayoutChanged } from './changes'
import { safeArea, toBox } from './geometry'
import { tidyPage, type MeasureStory } from './tidy'

const doc = { pageWidthIn: 11, pageHeightIn: 17, safeIn: 0.5 } as PublicationDoc
const area = safeArea(doc)

function block(id: string, kind: Block['kind'], xIn: number, yIn: number, wIn: number, hIn: number, extra: Partial<Block> = {}): Block {
  return { id, kind, xIn, yIn, wIn, hIn, rotationDeg: 0, z: 0, locked: false, style: {}, content: { type: 'ref', contentType: 'article', contentId: `c-${id}` }, ...extra }
}
const page = (blocks: Block[]): Page => ({ id: 'p1', index: 0, background: 'paper', blocks })
const at = (blocks: Block[], id: string) => blocks.find((b) => b.id === id)!

describe('clusterLines', () => {
  it('joins values within the tolerance into one line on the 1/8 grid', () => {
    const lines = clusterLines([1, 1.2, 1.3, 5])
    expect(lines.get(1)).toBe(lines.get(1.3))
    expect(lines.get(1)).toBe(1.125)
    expect(lines.get(5)).toBe(5)
  })
})

describe('alignColumns', () => {
  it('pushes outer edges to the margins and makes a 0.25 in gutter between neighbours', () => {
    const boxes = [block('a', 'story', 0.7, 1, 4.6, 5), block('b', 'story', 5.6, 1.2, 4.6, 5)].map(toBox)
    const [a, b] = alignColumns(boxes, area)
    expect(a.xIn).toBe(0.5)
    expect(b.xIn + b.wIn).toBe(10.5)
    expect(b.xIn - (a.xIn + a.wIn)).toBe(0.25)
  })

  it('lines up nearly matching edges of stacked boxes', () => {
    const boxes = [block('a', 'story', 0.5, 1, 5, 3), block('b', 'photo', 0.6, 5, 4.8, 3)].map(toBox)
    const [a, b] = alignColumns(boxes, area)
    expect(b.xIn).toBe(a.xIn)
    expect(b.wIn).toBe(a.wIn)
  })

  it('leaves locked boxes alone', () => {
    const boxes = [block('a', 'ad', 2, 2, 3, 3, { locked: true })].map(toBox)
    expect(alignColumns(boxes, area)[0]).toEqual(boxes[0])
  })
})

describe('tidyPage', () => {
  // A story's text needs 4 in at any width; other boxes are not measured.
  const measure: MeasureStory = (b) => (b.kind === 'story' ? 4 : null)

  it('fits stories, stacks with 0.25 in gaps, and gives leftover height to the photo', () => {
    const p = page([
      block('s1', 'story', 0.5, 0.5, 10, 6), // too tall: shrinks to 4
      block('ph', 'photo', 0.5, 6.75, 10, 3),
      block('s2', 'story', 0.5, 10, 10, 2), // cut off: grows to 4
    ])
    const { blocks, problems, blocked } = tidyPage(doc, p, measure)
    expect(blocked).toBe(false)
    expect(problems).toEqual([])
    expect(at(blocks, 's1').hIn).toBe(4)
    expect(at(blocks, 's2').hIn).toBe(4)
    expect(at(blocks, 'ph').yIn).toBe(0.5 + 4 + 0.25)
    expect(at(blocks, 's2').yIn).toBe(at(blocks, 'ph').yIn + at(blocks, 'ph').hIn + 0.25)
    expect(at(blocks, 's2').yIn + 4).toBe(16.5) // the column ends at the bottom margin
  })

  it('shrinks a photo to make room for a story that grew', () => {
    const p = page([block('ph', 'photo', 0.5, 0.5, 10, 12), block('s1', 'story', 0.5, 12.75, 10, 2)])
    const { blocks, blocked } = tidyPage(doc, p, measure)
    expect(blocked).toBe(false)
    expect(at(blocks, 's1').hIn).toBe(4)
    expect(at(blocks, 's1').yIn + 4).toBe(16.5)
    expect(at(blocks, 'ph').hIn).toBe(16 - 4 - 0.25)
  })

  it('tries another column count, then reports a story that cannot fit', () => {
    const p = page([block('s1', 'story', 0.5, 0.5, 10, 4)])
    const big: MeasureStory = (_b, _w, cols) => (cols === 3 ? 17 : 20)
    const { blocks, problems, blocked } = tidyPage(doc, p, big)
    expect(at(blocks, 's1').style.columns).toBe(3)
    expect(problems).toEqual(['s1'])
    expect(at(blocks, 's1').hIn).toBe(16) // cut to the page
    expect(blocked).toBe(false)
  })

  it('keeps locked boxes still and stacks under them', () => {
    const p = page([block('m', 'masthead', 0.5, 0.5, 10, 2, { locked: true }), block('s1', 'story', 0.5, 3, 10, 8)])
    const { blocks } = tidyPage(doc, p, measure)
    expect(at(blocks, 'm')).toEqual(p.blocks[0])
    expect(at(blocks, 's1').yIn).toBe(2.75)
  })

  it('snaps unmeasured heights to the 1/8 in grid', () => {
    const p = page([block('h', 'headline', 0.5, 0.5, 10, 2.2), block('ph', 'photo', 0.5, 3, 10, 5)])
    const { blocks, blocked } = tidyPage(doc, p, measure)
    expect(at(blocks, 'h').hIn).toBe(2.25)
    expect(blocked).toBe(false)
  })

  it('takes height from a too-tall story above when the box below cannot give enough', () => {
    const p = page([block('s1', 'story', 0.5, 0.5, 10, 10), block('ph', 'photo', 0.5, 11, 10, 3)])
    const huge: MeasureStory = (b) => (b.kind === 'story' ? 20 : null)
    const { blocks, problems, blocked } = tidyPage(doc, p, huge)
    expect(blocked).toBe(false)
    expect(problems).toContain('s1')
    expect(at(blocks, 'ph').yIn + at(blocks, 'ph').hIn).toBeLessThanOrEqual(16.5)
  })

  it('does not widen a box into a locked box beside it', () => {
    const p = page([block('s1', 'story', 0.75, 0.5, 5, 4), block('ad', 'ad', 6, 0.5, 4.5, 4, { locked: true })])
    const { blocks, blocked } = tidyPage(doc, p, measure)
    expect(blocked).toBe(false)
    expect(at(blocks, 's1').xIn + at(blocks, 's1').wIn).toBeLessThanOrEqual(6)
  })

  it('keeps a full-width story under two columns as their floor and cuts only the overflowing column', () => {
    // Page 2 of the real paper: 11 x 17 with a 0.375 in margin, so the safe area is 10.25 in wide.
    const d = { pageWidthIn: 11, pageHeightIn: 17, safeIn: 0.375 } as PublicationDoc
    const p = page([
      block('L1', 'story', 0.375, 0.375, 6.25, 6, { style: { columns: 2 } }),
      block('LP', 'photo', 0.375, 6.625, 6.25, 6.625),
      block('R1', 'story', 6.875, 0.375, 3.75, 7),
      block('RP', 'photo', 6.875, 7.625, 3.75, 3),
      block('R2', 'story', 6.875, 10.875, 3.75, 2.375),
      block('W', 'story', 0.375, 13.5, 10.25, 3.125),
    ])
    // L1 fits at 2 columns (a 3-column version would be shorter); W fits; the right column needs 17.5 in.
    const fit: MeasureStory = (b, _w, cols) =>
      b.id === 'L1' ? ({ 1: 8, 2: 6, 3: 5 } as Record<number, number>)[cols] ?? 6 : b.id === 'W' ? 3.125 : b.kind === 'story' ? 7 : null
    const { blocks, problems, blocked } = tidyPage(d, p, fit)
    expect(blocked).toBe(false)
    expect(at(blocks, 'W')).toMatchObject({ xIn: 0.375, yIn: 13.5, wIn: 10.25, hIn: 3.125 })
    expect(at(blocks, 'L1').style.columns).toBe(2)
    expect(at(blocks, 'L1').hIn).toBe(6)
    expect(at(blocks, 'LP').yIn + at(blocks, 'LP').hIn).toBe(13.25) // the left column fills down to W
    expect(at(blocks, 'RP').hIn).toBe(1) // the photo in the overflowing column gives its height first
    expect(at(blocks, 'R1').hIn).toBe(7)
    expect(at(blocks, 'R2').yIn + at(blocks, 'R2').hIn).toBe(13.25)
    expect(problems).toEqual(['R2'])
  })

  it('changes nothing but layout fields', () => {
    const p = page([block('s1', 'story', 0.6, 0.6, 9.8, 6, { style: { columns: 2, inlinePhotos: '[]' } }), block('ad', 'ad', 0.5, 7, 10, 3)])
    const { blocks } = tidyPage(doc, p, measure)
    expect(onlyLayoutChanged(p.blocks, blocks)).toBe(true)
    expect(describeChanges(p.blocks, blocks).map((c) => c.blockId).sort()).toEqual(['ad', 's1'])
  })
})
