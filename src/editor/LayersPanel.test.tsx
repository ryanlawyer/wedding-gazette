import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { addBlock, createDoc, findBlock, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { LayersPanel } from './LayersPanel'
import { useEditorStore } from './store'

beforeEach(() => {
  let doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
  doc = addBlock(doc, 'id-1', newBlock('story', {}, sequentialIds('s')))
  doc = addBlock(doc, 'id-1', newBlock('photo', {}, sequentialIds('p')))
  useEditorStore.getState().load(doc)
})

const zOrder = () => [...useEditorStore.getState().doc!.pages[0].blocks].sort((a, b) => a.z - b.z).map((b) => b.kind)

describe('LayersPanel', () => {
  it('lists blocks top-first and selects on click', () => {
    render(<LayersPanel />)
    const names = screen.getAllByRole('button').filter((b) => /^(story|photo)/.test(b.textContent ?? '')).map((b) => b.textContent)
    expect(names).toEqual(['photo', 'story'])
    fireEvent.click(screen.getByRole('button', { name: 'story' }))
    expect(useEditorStore.getState().selectedBlockId).toBe('s-1')
  })
  it('reorders and locks', () => {
    render(<LayersPanel />)
    fireEvent.click(screen.getByRole('button', { name: 'Bring story forward' }))
    expect(zOrder()).toEqual(['photo', 'story'])
    fireEvent.click(screen.getByRole('button', { name: 'Send story backward' }))
    expect(zOrder()).toEqual(['story', 'photo'])
    fireEvent.click(screen.getByRole('button', { name: 'Lock photo' }))
    expect(findBlock(useEditorStore.getState().doc!, 'p-1')!.block.locked).toBe(true)
    expect(screen.getByRole('button', { name: 'Unlock photo' })).toBeInTheDocument()
  })
  it('says when the page is empty', () => {
    useEditorStore.getState().setCurrentPage('id-2')
    render(<LayersPanel />)
    expect(screen.getByText('No blocks on this page.')).toBeInTheDocument()
  })
})
