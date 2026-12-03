import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { emptyContentMap, type Article, type Photo } from '@/domain/content'
import { addBlock, createDoc, findBlock, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { inlinePhotosOf, newInlinePhoto, withInlinePhotos } from '@/domain/inlinePhoto'
import { useContentStore } from '../contentStore'
import { useEditorStore } from '../store'
import { StoryPicturePanel } from './StoryPicturePanel'

const photo = (id: string, caption: string): Photo => ({
  id, publicationId: 'id-5', originalKey: 'k', mime: 'image/jpeg', widthPx: 800, heightPx: 600, caption, credit: '', variants: {}, treatment: 'halftone',
})
const article: Article = {
  id: 'a1', publicationId: 'id-5', sectionKind: 'profile', headline: 'H', deck: '', byline: '', dateline: '',
  body: 'One.\n\nTwo.\n\nThree.', pullQuote: null, status: 'draft', aiTranscript: [],
}

const current = () => findBlock(useEditorStore.getState().doc!, 'b-1')!.block
const ids = () => inlinePhotosOf(current()).map((p) => p.photoId)
/** The panel gets the block from the store, as the Inspector passes it in. */
function Panel() {
  const block = useEditorStore((s) => findBlock(s.doc!, 'b-1')!.block)
  return <StoryPicturePanel block={block} />
}
const renderPanel = () => render(<Panel />)

function load(style: Record<string, string | number | boolean>) {
  let doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
  doc = addBlock(doc, 'id-1', newBlock('story', { style, content: { type: 'ref', contentType: 'article', contentId: 'a1' } }, sequentialIds('b')))
  useEditorStore.getState().load(doc)
  const photos = { ph1: photo('ph1', 'First dance'), ph2: photo('ph2', 'Cake'), ph3: photo('ph3', 'Toast') }
  useContentStore.getState().setAll(doc.id, { ...emptyContentMap(), photos, articles: { a1: article } })
}

describe('StoryPicturePanel', () => {
  beforeEach(() => load({ columns: 2 }))

  it('adds a second picture after the first one, placed further down the text', () => {
    renderPanel()
    fireEvent.change(screen.getByLabelText('Picture in the story'), { target: { value: 'ph1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add another picture' }))
    fireEvent.change(screen.getByLabelText('Another picture'), { target: { value: 'ph2' } })
    expect(ids()).toEqual(['ph1', 'ph2'])
    expect(inlinePhotosOf(current()).map((p) => p.after)).toEqual([0, 2])
    expect(screen.getByText('Picture 2')).toBeInTheDocument()
  })

  it('sets where a picture sits in the text, from the story paragraphs', () => {
    renderPanel()
    fireEvent.change(screen.getByLabelText('Picture in the story'), { target: { value: 'ph1' } })
    const place = screen.getByLabelText('Place in text') as HTMLSelectElement
    expect(Array.from(place.options).map((o) => o.text)).toEqual(['Start of story', 'After paragraph 1', 'After paragraph 2', 'After paragraph 3'])
    fireEvent.change(place, { target: { value: '2' } })
    expect(inlinePhotosOf(current())[0].after).toBe(2)
  })

  it('moves a picture up and down, and removes one', () => {
    load({ columns: 2, ...withInlinePhotos({}, [newInlinePhoto('ph1'), newInlinePhoto('ph2', 1), newInlinePhoto('ph3', 2)]) })
    renderPanel()
    expect(screen.getAllByRole('button', { name: 'Move up' })[0]).toBeDisabled()
    expect(screen.getAllByRole('button', { name: 'Move down' })[2]).toBeDisabled()
    fireEvent.click(screen.getAllByRole('button', { name: 'Move down' })[0])
    expect(ids()).toEqual(['ph2', 'ph1', 'ph3'])
    fireEvent.click(screen.getAllByRole('button', { name: 'Move up' })[2])
    expect(ids()).toEqual(['ph2', 'ph3', 'ph1'])
    fireEvent.click(screen.getAllByRole('button', { name: 'Remove picture' })[1])
    expect(ids()).toEqual(['ph2', 'ph1'])
  })

  it('sizes a picture with a slider or a number from 20% to 100%, and says when the box scales it down', () => {
    renderPanel()
    fireEvent.change(screen.getByLabelText('Picture in the story'), { target: { value: 'ph1' } })
    fireEvent.change(screen.getByLabelText('Picture size (% of the column)'), { target: { value: '73' } })
    expect(inlinePhotosOf(current())[0].widthPct).toBe(73)
    const box = screen.getByLabelText('Picture size (%)')
    fireEvent.change(box, { target: { value: '7' } }) // on the way to 75: not saved yet
    expect(inlinePhotosOf(current())[0].widthPct).toBe(73)
    fireEvent.change(box, { target: { value: '75' } })
    expect(inlinePhotosOf(current())[0].widthPct).toBe(75)
    fireEvent.change(box, { target: { value: '150' } })
    fireEvent.blur(box)
    expect(inlinePhotosOf(current())[0].widthPct).toBe(100)
    // The story box is the default 1in tall, so a full-column picture is shown smaller.
    expect(screen.getByRole('status')).toHaveTextContent(/Shown at \d+% so the whole picture fits/)
  })

  it('drops a late photo change once that picture has moved, so it never lands on another picture', async () => {
    load({ columns: 2, ...withInlinePhotos({}, [newInlinePhoto('ph1'), newInlinePhoto('ph2', 1)]) })
    let finish: (p: Photo) => void = () => {}
    useContentStore.setState({ uploadPhoto: () => new Promise<Photo>((resolve) => { finish = resolve }) })
    renderPanel()
    const file = new File(['x'], 'new.jpg', { type: 'image/jpeg' })
    fireEvent.change(screen.getAllByLabelText(/Upload a photo/)[1], { target: { files: [file] } }) // for ph2
    fireEvent.click(screen.getAllByRole('button', { name: 'Move up' })[1])
    expect(ids()).toEqual(['ph2', 'ph1'])
    await act(async () => finish(photo('ph3', 'New')))
    expect(ids()).toEqual(['ph2', 'ph1'])
  })

  it('adds nothing when the upload for another picture finishes after Cancel', async () => {
    load({ columns: 2, ...withInlinePhotos({}, [newInlinePhoto('ph1')]) })
    let finish: (p: Photo) => void = () => {}
    useContentStore.setState({ uploadPhoto: () => new Promise<Photo>((resolve) => { finish = resolve }) })
    renderPanel()
    fireEvent.click(screen.getByRole('button', { name: 'Add another picture' }))
    const file = new File(['x'], 'new.jpg', { type: 'image/jpeg' })
    fireEvent.change(screen.getAllByLabelText(/Upload a photo/)[1], { target: { files: [file] } })
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await act(async () => finish(photo('ph3', 'New')))
    expect(ids()).toEqual(['ph1'])
  })

  it('adds nothing when the upload for another picture finishes after the last picture is removed', async () => {
    load({ columns: 2, ...withInlinePhotos({}, [newInlinePhoto('ph1')]) })
    let finish: (p: Photo) => void = () => {}
    useContentStore.setState({ uploadPhoto: () => new Promise<Photo>((resolve) => { finish = resolve }) })
    renderPanel()
    fireEvent.click(screen.getByRole('button', { name: 'Add another picture' }))
    fireEvent.change(screen.getAllByLabelText(/Upload a photo/)[1], { target: { files: [new File(['x'], 'n.jpg', { type: 'image/jpeg' })] } })
    fireEvent.click(screen.getByRole('button', { name: 'Remove picture' }))
    await act(async () => finish(photo('ph3', 'New')))
    expect(ids()).toEqual([])
  })

  it('adds nothing when the first upload finishes after a picture was picked and removed meanwhile', async () => {
    let finish: (p: Photo) => void = () => {}
    useContentStore.setState({ uploadPhoto: () => new Promise<Photo>((resolve) => { finish = resolve }) })
    renderPanel()
    fireEvent.change(screen.getByLabelText(/Upload a photo/), { target: { files: [new File(['x'], 'n.jpg', { type: 'image/jpeg' })] } })
    fireEvent.change(screen.getByLabelText('Picture in the story'), { target: { value: 'ph1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Remove picture' }))
    await act(async () => finish(photo('ph3', 'New')))
    expect(ids()).toEqual([])
  })

  it('adds the first picture when its upload finishes undisturbed', async () => {
    let finish: (p: Photo) => void = () => {}
    useContentStore.setState({ uploadPhoto: () => new Promise<Photo>((resolve) => { finish = resolve }) })
    renderPanel()
    fireEvent.change(screen.getByLabelText(/Upload a photo/), { target: { files: [new File(['x'], 'n.jpg', { type: 'image/jpeg' })] } })
    await act(async () => finish(photo('ph3', 'New')))
    expect(ids()).toEqual(['ph3'])
  })

  it('hides "Add another picture" at four pictures', () => {
    load({ columns: 2, ...withInlinePhotos({}, ['ph1', 'ph2', 'ph3', 'ph1'].map((id) => newInlinePhoto(id))) })
    renderPanel()
    expect(screen.getAllByLabelText('Picture in the story')).toHaveLength(4)
    expect(screen.queryByRole('button', { name: 'Add another picture' })).toBeNull()
  })

  it('edits a story saved with the old single-picture keys and saves it in the list shape', () => {
    load({ columns: 2, inlinePhotoId: 'ph1', inlinePhotoSide: 'left', inlinePhotoWidth: 67 })
    renderPanel()
    expect((screen.getByLabelText('Picture side') as HTMLSelectElement).value).toBe('left')
    fireEvent.change(screen.getByLabelText('Crop shape'), { target: { value: 'square' } })
    expect(inlinePhotosOf(current())).toEqual([{ photoId: 'ph1', side: 'left', widthPct: 67, showCaption: true, shape: 'square', after: 0 }])
    expect(current().style).not.toHaveProperty('inlinePhotoId')
  })
})
