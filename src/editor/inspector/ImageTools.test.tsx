import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyContentMap, type Ad, type Photo } from '@/domain/content'
import { addBlock, createDoc, findBlock, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { useContentStore } from '../contentStore'
import { useEditorStore } from '../store'
import { AdImageTools, PhotoImageTools } from './ImageTools'

const photo = (id: string, extra: Partial<Photo> = {}): Photo => ({
  id, publicationId: 'id-5', originalKey: `k-${id}`, mime: 'image/jpeg', widthPx: 100, heightPx: 100,
  caption: '', credit: '', variants: {}, treatment: 'grayscale', source: 'upload', ...extra,
})
const upload = photo('p-up')
const stylized = photo('p-st', { source: 'stylized', sourcePhotoId: 'p-up' })
const generated = photo('p-gen', { source: 'generated' })

const respond = (status: number, body: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status }))

function setup(attached: Photo, photos: Photo[]) {
  let doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
  doc = addBlock(doc, 'id-1', newBlock('photo', { content: { type: 'ref', contentType: 'photo', contentId: attached.id } }, sequentialIds('b')))
  useEditorStore.getState().load(doc)
  useEditorStore.getState().select('b-1')
  useContentStore.getState().setAll(doc.id, { ...emptyContentMap(), photos: Object.fromEntries(photos.map((p) => [p.id, p])) })
  return findBlock(useEditorStore.getState().doc!, 'b-1')!.block
}

const attachedId = () => {
  const c = findBlock(useEditorStore.getState().doc!, 'b-1')!.block.content
  return c.type === 'ref' ? c.contentId : null
}

afterEach(() => vi.unstubAllGlobals())

describe('PhotoImageTools stylize', () => {
  beforeEach(() => vi.stubGlobal('fetch', respond(201, { success: true, data: stylized })))

  it('shows Stylize for an uploaded photo and stylizes it', async () => {
    const fetchMock = respond(201, { success: true, data: stylized })
    vi.stubGlobal('fetch', fetchMock)
    render(<PhotoImageTools block={setup(upload, [upload])} />)
    fireEvent.click(screen.getByRole('button', { name: 'Stylize this photo' }))
    await waitFor(() => expect(attachedId()).toBe('p-st'))
    expect(JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string).photoId).toBe('p-up')
  })

  it('keeps Stylize visible for a stylized photo and restyles its uploaded source', async () => {
    const fetchMock = respond(201, { success: true, data: photo('p-st2', { source: 'stylized', sourcePhotoId: 'p-up' }) })
    vi.stubGlobal('fetch', fetchMock)
    render(<PhotoImageTools block={setup(stylized, [upload, stylized])} />)
    fireEvent.click(screen.getByRole('button', { name: 'Stylize this photo' }))
    await waitFor(() => expect(attachedId()).toBe('p-st2'))
    expect(JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string).photoId).toBe('p-up')
  })

  it('goes back to the original upload with "Use the original photo"', () => {
    render(<PhotoImageTools block={setup(stylized, [upload, stylized])} />)
    fireEvent.click(screen.getByRole('button', { name: 'Use the original photo' }))
    expect(attachedId()).toBe('p-up')
  })

  it('does not offer "Use the original photo" for the upload itself', () => {
    render(<PhotoImageTools block={setup(upload, [upload])} />)
    expect(screen.queryByRole('button', { name: 'Use the original photo' })).toBeNull()
  })

  it('hides Stylize for a generated photo and for a stylized photo whose source is missing', () => {
    const { unmount } = render(<PhotoImageTools block={setup(generated, [generated])} />)
    expect(screen.queryByRole('button', { name: 'Stylize this photo' })).toBeNull()
    unmount()
    render(<PhotoImageTools block={setup(stylized, [stylized])} />)
    expect(screen.queryByRole('button', { name: 'Stylize this photo' })).toBeNull()
  })

  it('shows a failed stylize next to its own button, and says the redraw takes about 30 seconds', async () => {
    let finish!: (r: Response) => void
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((r) => { finish = r })))
    render(<PhotoImageTools block={setup(upload, [upload])} />)
    fireEvent.click(screen.getByRole('button', { name: 'Stylize this photo' }))
    expect(await screen.findByText(/about 30 seconds/)).toBeInTheDocument()
    finish(new Response(JSON.stringify({ success: false, error: 'The redraw failed.' }), { status: 502 }))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('The redraw failed.')
    expect(alert.closest('section, div')?.textContent).toContain('Stylize this photo')
    expect(screen.getAllByRole('alert')).toHaveLength(1)
  })
})

describe('AdImageTools note', () => {
  const ad = (imagePhotoId: string | null): Ad => ({ id: 'ad-1', publicationId: 'id-5', adKind: 'display', headline: '', body: '', imagePhotoId, style: {} })
  beforeEach(() => {
    useContentStore.getState().setAll('id-5', { ...emptyContentMap(), photos: { 'p-up': upload, 'p-gen': generated } })
  })

  it('shows "Illustration added." only for a generated illustration', () => {
    const { unmount } = render(<AdImageTools ad={ad('p-gen')} />)
    expect(screen.getByText('Illustration added.')).toBeInTheDocument()
    unmount()
    render(<AdImageTools ad={ad('p-up')} />)
    expect(screen.queryByText('Illustration added.')).toBeNull()
  })

  it('shows no note when the ad has no image', () => {
    render(<AdImageTools ad={ad(null)} />)
    expect(screen.queryByText('Illustration added.')).toBeNull()
  })
})
