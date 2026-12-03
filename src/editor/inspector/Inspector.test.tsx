import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyContentMap, type Article } from '@/domain/content'
import { addBlock, createDoc, findBlock, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { inlinePhotosOf } from '@/domain/inlinePhoto'
import { useContentStore } from '../contentStore'
import { useEditorStore } from '../store'
import { Inspector } from './Inspector'

const created: Article = {
  id: 'a9', publicationId: 'id-5', sectionKind: 'front-page-lead', headline: '', deck: '', byline: '', dateline: '',
  body: '', pullQuote: null, status: 'draft', aiTranscript: [],
}

beforeEach(() => {
  let doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
  doc = addBlock(doc, 'id-1', newBlock('story', {}, sequentialIds('b')))
  useEditorStore.getState().load(doc)
  useEditorStore.getState().select('b-1')
  useContentStore.getState().setAll(doc.id, emptyContentMap())
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ success: true, data: created }), { status: 201 })))
})
afterEach(() => vi.unstubAllGlobals())

describe('Inspector', () => {
  it('tells you to select a block when nothing is selected', () => {
    useEditorStore.getState().select(null)
    render(<Inspector />)
    expect(screen.getByText(/Select a block/)).toBeInTheDocument()
  })
  it('creates a story for an empty story block, links it, and edits its headline', async () => {
    render(<Inspector />)
    fireEvent.click(screen.getByRole('button', { name: 'New story' }))
    await waitFor(() => expect(findBlock(useEditorStore.getState().doc!, 'b-1')!.block.content).toEqual({ type: 'ref', contentType: 'article', contentId: 'a9' }))
    fireEvent.change(await screen.findByLabelText('Headline'), { target: { value: 'Ryan to Nicole: I Do' } })
    expect(useContentStore.getState().content.articles.a9.headline).toBe('Ryan to Nicole: I Do')
  })
  it('puts a Photobook picture inside the story, sets its side, and removes it', () => {
    const ph = { id: 'ph1', publicationId: 'id-5', originalKey: 'k', mime: 'image/jpeg', widthPx: 800, heightPx: 600, caption: 'The first dance', credit: '', variants: {}, treatment: 'halftone' as const }
    useContentStore.getState().setAll(useEditorStore.getState().doc!.id, { ...emptyContentMap(), photos: { ph1: ph } })
    render(<Inspector />)
    const block = () => findBlock(useEditorStore.getState().doc!, 'b-1')!.block
    fireEvent.change(screen.getByLabelText('Picture in the story'), { target: { value: 'ph1' } })
    expect(inlinePhotosOf(block()).map((p) => p.photoId)).toEqual(['ph1'])
    fireEvent.change(screen.getByLabelText('Picture side'), { target: { value: 'left' } })
    expect(inlinePhotosOf(block())[0].side).toBe('left')
    fireEvent.click(screen.getByRole('button', { name: 'Remove picture' }))
    expect(inlinePhotosOf(block())).toEqual([])
    expect(Object.keys(block().style).filter((k) => k.startsWith('inlinePhoto'))).toEqual([])
  })
  it('edits the story picture in place: crop shape, look, caption, credit, and a sharpness note', () => {
    const ph = { id: 'ph1', publicationId: 'id-5', originalKey: 'k', mime: 'image/jpeg', widthPx: 800, heightPx: 600, caption: 'The first dance', credit: '', variants: {}, treatment: 'halftone' as const, source: 'upload' as const }
    useContentStore.getState().setAll(useEditorStore.getState().doc!.id, { ...emptyContentMap(), photos: { ph1: ph } })
    render(<Inspector />)
    fireEvent.change(screen.getByLabelText('Picture in the story'), { target: { value: 'ph1' } })
    expect(screen.getByText(/dpi at this size/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Upload a photo/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Crop shape'), { target: { value: 'wide' } })
    expect(inlinePhotosOf(findBlock(useEditorStore.getState().doc!, 'b-1')!.block)[0].shape).toBe('wide')
    fireEvent.change(screen.getByLabelText('Look'), { target: { value: 'grayscale' } })
    fireEvent.change(screen.getByLabelText('Caption'), { target: { value: 'Last dance' } })
    fireEvent.change(screen.getByLabelText('Credit'), { target: { value: 'A. Guest' } })
    expect(useContentStore.getState().content.photos.ph1).toMatchObject({ treatment: 'grayscale', caption: 'Last dance', credit: 'A. Guest' })
  })
  it('edits position in inches', () => {
    render(<Inspector />)
    fireEvent.change(screen.getByLabelText('X (in)'), { target: { value: '2.5' } })
    expect(findBlock(useEditorStore.getState().doc!, 'b-1')!.block.xIn).toBe(2.5)
  })
})

describe('Inspector tabs', () => {
  it('has Box, Paper and Layers tabs, and shows the Paper settings under Paper', () => {
    render(<Inspector />)
    const tabs = screen.getAllByRole('tab')
    expect(tabs.map((t) => t.textContent)).toEqual(['Box', 'Paper', 'Layers'])
    expect(screen.getByRole('tab', { name: 'Box' })).toHaveAttribute('aria-selected', 'true')
    fireEvent.click(screen.getByRole('tab', { name: 'Paper' }))
    expect(screen.getByRole('tab', { name: 'Paper' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByLabelText('Paper name')).toBeInTheDocument()
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Paper')
  })
  it('lists the page\'s boxes under Layers and moves between tabs with the arrow keys', () => {
    render(<Inspector />)
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Box' }), { key: 'ArrowRight' })
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Paper' }), { key: 'ArrowRight' })
    expect(screen.getByRole('tab', { name: 'Layers' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('button', { name: 'Bring story forward' })).toBeInTheDocument()
  })
  it('brings the Box tab forward when a box is picked on the page', () => {
    useEditorStore.getState().select(null)
    render(<Inspector />)
    fireEvent.click(screen.getByRole('tab', { name: 'Layers' }))
    act(() => useEditorStore.getState().select('b-1'))
    expect(screen.getByRole('tab', { name: 'Box' })).toHaveAttribute('aria-selected', 'true')
  })
  it('locks and removes the selected box from the Box tab', () => {
    render(<Inspector />)
    fireEvent.click(screen.getByRole('button', { name: 'Lock in place' }))
    expect(findBlock(useEditorStore.getState().doc!, 'b-1')!.block.locked).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Remove box' }))
    expect(findBlock(useEditorStore.getState().doc!, 'b-1')).toBeUndefined()
  })
})
