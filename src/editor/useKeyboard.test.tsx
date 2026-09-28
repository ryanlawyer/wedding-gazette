import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { addBlock, createDoc, findBlock, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { useEditorStore } from './store'
import { useKeyboard } from './useKeyboard'

const key = (k: string, opts: KeyboardEventInit = {}) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...opts }))

beforeEach(() => {
  let doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
  doc = addBlock(doc, 'id-1', newBlock('ad', { xIn: 1, yIn: 1 }, sequentialIds('b')))
  useEditorStore.getState().load(doc)
  useEditorStore.getState().select('b-1')
})

describe('useKeyboard', () => {
  it('nudges with arrows (1/16 in, shift 1/4 in), duplicates, deletes, undoes', () => {
    renderHook(() => useKeyboard())
    key('ArrowRight')
    key('ArrowDown', { shiftKey: true })
    expect(findBlock(useEditorStore.getState().doc!, 'b-1')!.block).toMatchObject({ xIn: 1.0625, yIn: 1.25 })
    key('d', { ctrlKey: true })
    expect(useEditorStore.getState().doc!.pages[0].blocks).toHaveLength(2)
    key('Delete')
    expect(useEditorStore.getState().doc!.pages[0].blocks).toHaveLength(1)
    key('z', { ctrlKey: true })
    expect(useEditorStore.getState().doc!.pages[0].blocks).toHaveLength(2)
    key('y', { ctrlKey: true })
    expect(useEditorStore.getState().doc!.pages[0].blocks).toHaveLength(1)
  })
  it('does not move or delete a locked block', () => {
    useEditorStore.getState().apply((d) => ({ ...d, pages: d.pages.map((p) => ({ ...p, blocks: p.blocks.map((b) => ({ ...b, locked: true })) })) }))
    renderHook(() => useKeyboard())
    key('ArrowRight')
    key('Delete')
    expect(findBlock(useEditorStore.getState().doc!, 'b-1')!.block.xIn).toBe(1)
  })
  it('ignores keys while typing in an input', () => {
    renderHook(() => useKeyboard())
    const input = document.createElement('input')
    document.body.appendChild(input)
    input.focus()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }))
    expect(useEditorStore.getState().doc!.pages[0].blocks).toHaveLength(1)
    input.remove()
  })
})
