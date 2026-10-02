import { describe, expect, it } from 'vitest'
import { sequentialIds } from './ids'
import {
  addBlock, addPage, createDoc, duplicateBlock, findBlock, movePage, newBlock,
  removeBlock, removePage, renamePage, reorderBlockZ, updateBlock,
} from './doc'
import { PAGE_NAME_MAX } from './types'
import { MIN_BLOCK_IN } from './units'

const make = () => createDoc({ slug: 'test-paper', title: 'Test Paper' }, sequentialIds())

describe('createDoc', () => {
  it('creates a tabloid with 4 pages and default theme', () => {
    const doc = make()
    expect(doc.pageWidthIn).toBe(11)
    expect(doc.pageHeightIn).toBe(17)
    expect(doc.bleedIn).toBe(0.125)
    expect(doc.safeIn).toBe(0.375)
    expect(doc.pages).toHaveLength(4)
    expect(doc.pages.map((p) => p.index)).toEqual([0, 1, 2, 3])
    expect(doc.theme.fontBody).toBeTruthy()
  })
})

describe('pages', () => {
  it('addPage appends with the next index and does not mutate', () => {
    const doc = make()
    const next = addPage(doc, sequentialIds('p'))
    expect(doc.pages).toHaveLength(4)
    expect(next.pages).toHaveLength(5)
    expect(next.pages[4].index).toBe(4)
    expect(next.pages[4].id).toBe('p-1')
  })
  it('removePage renumbers and refuses to remove the last page', () => {
    const doc = make()
    const next = removePage(doc, doc.pages[1].id)
    expect(next.pages.map((p) => p.index)).toEqual([0, 1, 2])
    let one = doc
    for (const p of doc.pages.slice(1)) one = removePage(one, p.id)
    expect(one.pages).toHaveLength(1)
    expect(removePage(one, one.pages[0].id)).toBe(one)
  })
  it('movePage moves and renumbers', () => {
    const doc = make()
    const first = doc.pages[0].id
    const next = movePage(doc, first, 2)
    expect(next.pages.map((p) => p.id)[2]).toBe(first)
    expect(next.pages.map((p) => p.index)).toEqual([0, 1, 2, 3])
  })
  it('renamePage trims, caps the length, and clears on blank', () => {
    const doc = make()
    const id = doc.pages[1].id
    const named = renamePage(doc, id, '  Our story  ')
    expect(named.pages[1].name).toBe('Our story')
    expect(named.pages[0]).toBe(doc.pages[0])
    expect(renamePage(named, id, 'Our story')).toBe(named)
    expect(renamePage(doc, id, 'x'.repeat(100)).pages[1].name).toHaveLength(PAGE_NAME_MAX)
    const cleared = renamePage(named, id, '   ')
    expect('name' in cleared.pages[1]).toBe(false)
  })
})

describe('blocks', () => {
  it('newBlock has sane defaults', () => {
    const b = newBlock('headline', {}, sequentialIds('b'))
    expect(b).toMatchObject({ id: 'b-1', kind: 'headline', xIn: 1, yIn: 1, wIn: 3, hIn: 1, rotationDeg: 0, locked: false })
    expect(b.content).toEqual({ type: 'placeholder' })
  })
  it('addBlock assigns the top z and does not mutate', () => {
    const doc = make()
    const pageId = doc.pages[0].id
    const a = addBlock(doc, pageId, newBlock('story', {}, sequentialIds('a')))
    const b = addBlock(a, pageId, newBlock('photo', {}, sequentialIds('b')))
    expect(doc.pages[0].blocks).toHaveLength(0)
    expect(b.pages[0].blocks.map((x) => x.z)).toEqual([1, 2])
  })
  it('updateBlock applies a patch, clamps min size, and allows negative positions', () => {
    const doc = addBlock(make(), 'id-1', newBlock('ad', {}, sequentialIds('b')))
    const next = updateBlock(doc, 'b-1', { xIn: -0.5, wIn: 0.01, hIn: 0.01 })
    const { block } = findBlock(next, 'b-1')!
    expect(block.xIn).toBe(-0.5)
    expect(block.wIn).toBe(MIN_BLOCK_IN)
    expect(block.hIn).toBe(MIN_BLOCK_IN)
    expect(findBlock(doc, 'b-1')!.block.xIn).toBe(1)
  })
  it('updateBlock on unknown id returns the same doc', () => {
    const doc = make()
    expect(updateBlock(doc, 'nope', { xIn: 2 })).toBe(doc)
  })
  it('removeBlock removes', () => {
    const doc = addBlock(make(), 'id-1', newBlock('ad', {}, sequentialIds('b')))
    expect(removeBlock(doc, 'b-1').pages[0].blocks).toHaveLength(0)
  })
  it('duplicateBlock offsets by 1/4 inch and goes on top', () => {
    const doc = addBlock(make(), 'id-1', newBlock('ad', { xIn: 2, yIn: 3 }, sequentialIds('b')))
    const next = duplicateBlock(doc, 'b-1', sequentialIds('c'))
    const copy = findBlock(next, 'c-1')!.block
    expect(copy).toMatchObject({ xIn: 2.25, yIn: 3.25, z: 2, kind: 'ad' })
  })
  it('reorderBlockZ moves forward/backward/front/back', () => {
    let doc = make()
    for (const k of ['a', 'b', 'c']) doc = addBlock(doc, 'id-1', newBlock('ad', {}, sequentialIds(k)))
    const order = (d: typeof doc) => [...d.pages[0].blocks].sort((x, y) => x.z - y.z).map((b) => b.id)
    expect(order(reorderBlockZ(doc, 'a-1', 'forward'))).toEqual(['b-1', 'a-1', 'c-1'])
    expect(order(reorderBlockZ(doc, 'c-1', 'backward'))).toEqual(['a-1', 'c-1', 'b-1'])
    expect(order(reorderBlockZ(doc, 'a-1', 'front'))).toEqual(['b-1', 'c-1', 'a-1'])
    expect(order(reorderBlockZ(doc, 'c-1', 'back'))).toEqual(['c-1', 'a-1', 'b-1'])
  })
})
