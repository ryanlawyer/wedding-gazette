'use client'

import { useEffect, useRef, useState } from 'react'
import {
  MAX_INLINE_PHOTOS, inlinePhotosOf, newInlinePhoto, storyParagraphs, withInlinePhotos, type InlinePhoto,
} from '@/domain/inlinePhoto'
import type { Block } from '@/domain/types'
import { useContentStore } from '../contentStore'
import { Section, SelectField } from './fields'
import { PhotoImageTools } from './ImageTools'
import { PhotoUpload } from './PhotoFields'
import { StoryPictureItem, photoOptions } from './StoryPictureItem'
import { useBlockEditing } from './useBlockEditing'

/** The list with item `i` moved by one place, or unchanged at either end. */
function moved(list: readonly InlinePhoto[], i: number, by: -1 | 1): InlinePhoto[] {
  const j = i + by
  if (j < 0 || j >= list.length) return [...list]
  return list.map((p, k) => (k === i ? list[j] : k === j ? list[i] : p))
}

/** Where a new picture goes: a little after the last one, so pictures spread through the text by default. */
const nextPlace = (list: readonly InlinePhoto[], paragraphCount: number): number =>
  list.length ? Math.min(paragraphCount, Math.max(...list.map((p) => p.after)) + 2) : 0

/** Upload or pick a photo for a new picture. With no pictures yet it reads as the story's one picture, as before. */
function AddPicture({ label, photos, onAdd, onCancel }: {
  label: string; photos: Parameters<typeof photoOptions>[0]; onAdd: (id: string) => void; onCancel?: () => void
}) {
  return (
    <>
      <PhotoUpload onUploaded={onAdd} />
      <SelectField label={label} value="" options={photoOptions(photos, onCancel ? 'Choose a photo' : 'No picture')}
        onChange={(id) => id && onAdd(id)} />
      {onCancel && <button type="button" className="btn self-start" onClick={onCancel}>Cancel</button>}
    </>
  )
}

/** The "Picture" section of a story box: up to four Photobook photos inside the article, the text wrapping around each. */
export function StoryPicturePanel({ block }: { block: Block }) {
  const { updateStyle } = useBlockEditing(block)
  const photos = useContentStore((s) => s.content.photos)
  const articleId = block.content.type === 'ref' && block.content.contentType === 'article' ? block.content.contentId : null
  const body = useContentStore((s) => (articleId ? s.content.articles[articleId]?.body ?? '' : ''))
  const paragraphCount = storyParagraphs(body).length
  const [adding, setAdding] = useState(false)
  // Counts closings of the "Another picture" form, so an upload still running when it is cancelled adds nothing.
  const addForm = useRef(0)
  const closeAddForm = () => { addForm.current += 1; setAdding(false) }
  const pictures = inlinePhotosOf(block)
  // Counts changes in how many pictures there are. The first-picture picker adds only if none happened since its
  // upload or drawing began, so a late one never lands on a story that gained and lost a picture meanwhile.
  const countChanges = useRef(0)
  const lastCount = useRef(pictures.length)
  if (lastCount.current !== pictures.length) {
    lastCount.current = pictures.length
    countChanges.current += 1
  }
  // Removing the last picture also closes the "Another picture" form, so its running upload adds nothing.
  useEffect(() => { if (!pictures.length) closeAddForm() }, [pictures.length])
  // Each edit reads the block's current pictures, so quick edits in a row never undo each other.
  const edit = (fn: (list: InlinePhoto[]) => InlinePhoto[]) =>
    updateStyle((style) => withInlinePhotos(style, fn(inlinePhotosOf({ ...block, style }))))
  const add = (id: string) => edit((list) => [...list, newInlinePhoto(id, nextPlace(list, paragraphCount))])
  /** Adds from the open "Another picture" form, unless that form was cancelled or closed since it opened. */
  const addFromForm = (form: number) => (id: string) => {
    if (form !== addForm.current) return
    add(id)
    closeAddForm()
  }

  if (!pictures.length) {
    const asked = countChanges.current
    const addFirst = (id: string) => { if (asked === countChanges.current) add(id) }
    return (
      <>
        <Section title="Picture">
          <AddPicture label="Picture in the story" photos={photos} onAdd={addFirst} />
        </Section>
        <PhotoImageTools block={block} target={{ photoId: null, use: addFirst }} />
      </>
    )
  }
  return (
    <>
      {pictures.map((picture, i) => (
        <StoryPictureItem key={i} block={block} picture={picture} index={i} count={pictures.length}
          paragraphCount={paragraphCount} photos={photos}
          onChange={(patch, shown) => edit((list) => list.map((p, k) => (k === i && p.photoId === shown ? { ...p, ...patch } : p)))}
          onMove={(by) => edit((list) => moved(list, i, by))}
          onRemove={(shown) => edit((list) => list.filter((p, k) => !(k === i && p.photoId === shown)))} />
      ))}
      {pictures.length < MAX_INLINE_PHOTOS && (
        <Section title="More pictures">
          {adding
            ? <AddPicture label="Another picture" photos={photos} onAdd={addFromForm(addForm.current)} onCancel={closeAddForm} />
            : <button type="button" className="btn self-start" onClick={() => setAdding(true)}>Add another picture</button>}
        </Section>
      )}
    </>
  )
}
