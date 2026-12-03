import { describe, expect, it } from 'vitest'
import type { Block, Page, PublicationDoc } from '@/domain/types'
import { fakeRearrange } from './fake'
import { rearrangeResult } from './schemas'
import { applyRearrange } from './validate'

const doc = { pageWidthIn: 11, pageHeightIn: 17, safeIn: 0.5 } as PublicationDoc

function block(id: string, kind: Block['kind'], xIn: number, yIn: number, wIn: number, hIn: number, extra: Partial<Block> = {}): Block {
  return { id, kind, xIn, yIn, wIn, hIn, rotationDeg: 0, z: 0, locked: false, style: { columns: 2 }, content: { type: 'ref', contentType: 'article', contentId: `c-${id}` }, ...extra }
}
const page: Page = {
  id: 'p1', index: 0, background: 'paper',
  blocks: [block('s1', 'story', 0.5, 0.5, 10, 5), block('ph', 'photo', 0.5, 6, 10, 4), block('lk', 'ad', 0.5, 11, 5, 3, { locked: true })],
}
const entry = (blockId: string, fields: Record<string, number | null> = {}) => ({ blockId, xIn: null, yIn: null, wIn: null, hIn: null, columns: null, headlinePt: null, ...fields })

describe('applyRearrange', () => {
  it('applies position, size, columns and headline size, snapped to the grid', () => {
    const { blocks, dropped } = applyRearrange(doc, page, { boxes: [entry('s1', { xIn: 0.5, yIn: 0.5, wIn: 4.9, hIn: 5.01, columns: 3, headlinePt: 48.4 })] })
    const s1 = blocks.find((b) => b.id === 's1')!
    expect(dropped).toBe(0)
    expect([s1.wIn, s1.hIn]).toEqual([4.875, 5])
    expect(s1.style).toEqual({ columns: 3, headSizePt: 48 })
    expect(s1.content).toEqual(page.blocks[0].content)
  })

  it('drops unknown boxes, locked boxes, and fields that break a rule', () => {
    const { blocks, dropped } = applyRearrange(doc, page, { boxes: [
      entry('nope', { xIn: 1 }),
      entry('lk', { xIn: 6 }),
      entry('ph', { xIn: 8, wIn: 5 }), // past the right margin
      entry('s1', { columns: 9, headlinePt: 500 }),
    ] })
    expect(dropped).toBe(5)
    expect(blocks).toEqual(page.blocks)
  })

  it('ignores content fields in the reply', () => {
    const parsed = rearrangeResult.parse({ boxes: [{ ...entry('ph', { yIn: 6.5 }), content: { type: 'text', text: 'hacked' }, kind: 'ad' }] })
    const ph = applyRearrange(doc, page, parsed).blocks.find((b) => b.id === 'ph')!
    expect(ph.yIn).toBe(6.5)
    expect(ph.kind).toBe('photo')
    expect(ph.content).toEqual(page.blocks[1].content)
  })

  it('puts a box back when its new place overlaps another box', () => {
    const { blocks } = applyRearrange(doc, page, { boxes: [entry('ph', { yIn: 3 })] })
    expect(blocks.find((b) => b.id === 'ph')!.yIn).toBe(6)
  })
})

describe('fakeRearrange', () => {
  it('places only movable boxes, in two columns', () => {
    const req = { pageWidthIn: 11, pageHeightIn: 17, safeIn: 0.5, boxes: page.blocks.map((b) => ({ id: b.id, kind: b.kind, xIn: b.xIn, yIn: b.yIn, wIn: b.wIn, hIn: b.hIn, fixed: b.locked })) }
    const out = fakeRearrange(req)
    expect(out.boxes.map((b) => b.blockId)).toEqual(['s1', 'ph'])
    expect(out.boxes[1].xIn).toBeGreaterThan(5)
  })
})
