import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyContentMap, withContent, type Photo } from '@/domain/content'
import { addBlock, createDoc, findBlock, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { useContentStore } from '../contentStore'
import { useEditorStore } from '../store'
import { Photobook } from './Photobook'

const photo = (id: string, caption = ''): Photo => ({
  id, publicationId: 'id-1', originalKey: `k/${id}`, mime: 'image/jpeg', widthPx: 800, heightPx: 600,
  caption, credit: '', variants: {}, treatment: 'halftone', source: 'upload',
})

function setup(selectPhotoBox: boolean) {
  let doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
  doc = addBlock(doc, 'id-1', newBlock('photo', {}, sequentialIds('b')))
  doc = addBlock(doc, 'id-1', newBlock('story', {}, sequentialIds('c')))
  useEditorStore.getState().load(doc)
  useEditorStore.getState().select(selectPhotoBox ? 'b-1' : 'c-1')
  let content = withContent(emptyContentMap(), 'photo', photo('p1', 'Cake'))
  content = withContent(content, 'photo', photo('p2', 'Toast'))
  useContentStore.getState().setAll(doc.id, content)
}

const card = (caption: string) => screen.getByLabelText(`Photo: ${caption}`)

beforeEach(() => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ success: true, data: {} }), { status: 200 }))))
afterEach(() => vi.unstubAllGlobals())

describe('Photobook', () => {
  it('marks photos Used or Unused', () => {
    setup(true)
    useEditorStore.getState().apply((d) => ({ ...d, pages: d.pages.map((p) => ({ ...p, blocks: p.blocks.map((b) => (b.id === 'b-1' ? { ...b, content: { type: 'ref' as const, contentType: 'photo' as const, contentId: 'p1' } } : b)) })) }))
    render(<Photobook onClose={() => {}} />)
    expect(within(card('Cake')).getByText('Used')).toBeInTheDocument()
    expect(within(card('Toast')).getByText('Unused')).toBeInTheDocument()
  })

  it('puts a photo in the selected photo box, and undo takes it back', () => {
    setup(true)
    render(<Photobook onClose={() => {}} />)
    fireEvent.click(within(card('Toast')).getByRole('button', { name: 'Use in selected box' }))
    expect(findBlock(useEditorStore.getState().doc!, 'b-1')!.block.content).toEqual({ type: 'ref', contentType: 'photo', contentId: 'p2' })
    useEditorStore.getState().undo()
    expect(findBlock(useEditorStore.getState().doc!, 'b-1')!.block.content).not.toEqual({ type: 'ref', contentType: 'photo', contentId: 'p2' })
  })

  it('disables Use in selected box, with a hint, when no photo box is selected', () => {
    setup(false)
    render(<Photobook onClose={() => {}} />)
    expect(within(card('Toast')).getByRole('button', { name: 'Use in selected box' })).toBeDisabled()
    expect(screen.getByText(/Select a photo box/)).toBeInTheDocument()
  })

  it('deletes an unused photo after a confirm step, and refuses a used one', async () => {
    setup(true)
    useEditorStore.getState().apply((d) => ({ ...d, pages: d.pages.map((p) => ({ ...p, blocks: p.blocks.map((b) => (b.id === 'b-1' ? { ...b, content: { type: 'ref' as const, contentType: 'photo' as const, contentId: 'p1' } } : b)) })) }))
    render(<Photobook onClose={() => {}} />)
    expect(within(card('Cake')).getByRole('button', { name: 'Delete' })).toBeDisabled()
    expect(within(card('Cake')).getByText(/in use/i)).toBeInTheDocument()

    fireEvent.click(within(card('Toast')).getByRole('button', { name: 'Delete' }))
    expect(useContentStore.getState().content.photos.p2).toBeDefined()
    fireEvent.click(within(card('Toast')).getByRole('button', { name: 'Yes, delete' }))
    await waitFor(() => expect(useContentStore.getState().content.photos.p2).toBeUndefined())
    expect(useContentStore.getState().content.photos.p1).toBeDefined()
  })

  it('uploads several files one at a time and one failure does not stop the rest', async () => {
    setup(true)
    let n = 0
    vi.stubGlobal('fetch', vi.fn(async () => {
      n += 1
      if (n === 2) return new Response(JSON.stringify({ success: false, error: 'Not an image.' }), { status: 400 })
      return new Response(JSON.stringify({ success: true, data: photo(`new${n}`, `New ${n}`) }), { status: 201 })
    }))
    render(<Photobook onClose={() => {}} />)
    const files = ['a.jpg', 'b.jpg', 'c.jpg'].map((name) => new File(['x'], name, { type: 'image/jpeg' }))
    fireEvent.change(screen.getByLabelText('Add photos'), { target: { files } })
    await waitFor(() => expect(screen.getByText('Not an image.')).toBeInTheDocument())
    await waitFor(() => expect(Object.keys(useContentStore.getState().content.photos)).toHaveLength(4))
    expect(useContentStore.getState().content.photos.new1).toBeDefined()
    expect(useContentStore.getState().content.photos.new3).toBeDefined()
  })
})
