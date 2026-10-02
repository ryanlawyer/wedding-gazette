import { beforeEach, describe, expect, it } from 'vitest'
import { addBlock, createDoc, newBlock, removeBlock, removePage } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { HISTORY_LIMIT, useEditorStore } from './store'

const fresh = () => createDoc({ slug: 's', title: 'T' }, sequentialIds())

beforeEach(() => {
  useEditorStore.getState().load(fresh())
})

describe('editor store', () => {
  it('load sets doc, first page, clean state', () => {
    const s = useEditorStore.getState()
    expect(s.doc?.id).toBe('id-5')
    expect(s.currentPageId).toBe('id-1')
    expect(s.dirty).toBe(false)
    expect(s.past).toEqual([])
  })
  it('apply pushes history, marks dirty, and ignores no-op reducers', () => {
    const s = useEditorStore.getState()
    s.apply((d) => addBlock(d, 'id-1', newBlock('ad', {}, sequentialIds('b'))))
    expect(useEditorStore.getState().dirty).toBe(true)
    expect(useEditorStore.getState().past).toHaveLength(1)
    s.apply((d) => d)
    expect(useEditorStore.getState().past).toHaveLength(1)
  })
  it('undo/redo round-trip and undo after save re-dirties', () => {
    const s = useEditorStore.getState()
    s.apply((d) => addBlock(d, 'id-1', newBlock('ad', {}, sequentialIds('b'))))
    s.markSaved()
    expect(useEditorStore.getState().dirty).toBe(false)
    s.undo()
    expect(useEditorStore.getState().doc?.pages[0].blocks).toHaveLength(0)
    expect(useEditorStore.getState().dirty).toBe(true)
    expect(useEditorStore.getState().canRedo()).toBe(true)
    s.redo()
    expect(useEditorStore.getState().doc?.pages[0].blocks).toHaveLength(1)
    expect(useEditorStore.getState().canRedo()).toBe(false)
  })
  it('caps history at HISTORY_LIMIT', () => {
    const s = useEditorStore.getState()
    for (let i = 0; i < HISTORY_LIMIT + 10; i++) s.apply((d) => addBlock(d, 'id-1', newBlock('ad', {}, sequentialIds(`b${i}`))))
    expect(useEditorStore.getState().past).toHaveLength(HISTORY_LIMIT)
  })
  it('clears selection when the selected block is removed', () => {
    const s = useEditorStore.getState()
    s.apply((d) => addBlock(d, 'id-1', newBlock('ad', {}, sequentialIds('b'))))
    s.select('b-1')
    expect(useEditorStore.getState().selectedBlockId).toBe('b-1')
    s.apply((d) => removeBlock(d, 'b-1'))
    expect(useEditorStore.getState().selectedBlockId).toBeNull()
  })
  it('falls back to a neighbouring page when the current page is removed', () => {
    const s = useEditorStore.getState()
    s.setCurrentPage('id-3')
    s.apply((d) => removePage(d, 'id-3'))
    expect(useEditorStore.getState().currentPageId).toBe('id-4')
    s.setCurrentPage('id-4')
    s.apply((d) => removePage(d, 'id-4'))
    expect(useEditorStore.getState().currentPageId).toBe('id-2')
  })
  it('undo and redo switch to the page they changed, and stay put on the current page', () => {
    const s = useEditorStore.getState()
    s.setCurrentPage('id-3')
    s.apply((d) => addBlock(d, 'id-3', newBlock('ad', {}, sequentialIds('b'))))
    s.setCurrentPage('id-1')
    s.undo()
    expect(useEditorStore.getState().currentPageId).toBe('id-3')
    s.setCurrentPage('id-1')
    s.redo()
    expect(useEditorStore.getState().currentPageId).toBe('id-3')
    s.undo()
    expect(useEditorStore.getState().currentPageId).toBe('id-3')
  })
  it('clamps zoom to the allowed range', () => {
    const s = useEditorStore.getState()
    s.setZoom(10)
    expect(useEditorStore.getState().zoom).toBe(2)
    s.setZoom(0.01)
    expect(useEditorStore.getState().zoom).toBe(0.25)
  })
})
