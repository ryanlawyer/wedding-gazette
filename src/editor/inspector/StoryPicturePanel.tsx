'use client'

import {
  INLINE_PHOTO_KEYS, INLINE_PHOTO_SHAPES, INLINE_PHOTO_SIDES, INLINE_PHOTO_WIDTHS, inlinePhotoOf, inlinePhotoSizeIn, withoutInlinePhoto,
  type InlinePhotoShape, type InlinePhotoSide,
} from '@/domain/inlinePhoto'
import type { Block } from '@/domain/types'
import { useContentStore } from '../contentStore'
import { CheckField, Section, SelectField } from './fields'
import { PhotoImageTools } from './ImageTools'
import { DpiNote, PhotoTextFields, PhotoUpload } from './PhotoFields'
import { useBlockEditing } from './useBlockEditing'

const WIDTH_LABELS: Record<number, string> = { 33: 'One third of a column', 50: 'Half a column', 67: 'Two thirds of a column', 100: 'Full column' }
const WIDTH_OPTIONS = INLINE_PHOTO_WIDTHS.map((w) => ({ value: String(w), label: WIDTH_LABELS[w] }))
const SHAPE_LABELS: Record<InlinePhotoShape, string> = { own: "Photo's own shape", square: 'Square', wide: 'Wide (3:2)', tall: 'Tall (2:3)' }
const SHAPE_OPTIONS = INLINE_PHOTO_SHAPES.map((s) => ({ value: s, label: SHAPE_LABELS[s] }))
const SIDE_OPTIONS = INLINE_PHOTO_SIDES.map((s) => ({ value: s, label: s === 'left' ? 'Left' : 'Right' }))

/** The "Picture" section of a story box: a Photobook photo inside the article, with the text wrapping around it. */
export function StoryPicturePanel({ block }: { block: Block }) {
  const { setStyle, updateStyle } = useBlockEditing(block)
  const photos = useContentStore((s) => s.content.photos)
  const inline = inlinePhotoOf(block)
  const options = [
    { value: '', label: 'No picture' },
    ...Object.values(photos).map((p) => ({ value: p.id, label: p.caption || `Photo ${p.widthPx}×${p.heightPx}` })),
  ]
  const choose = (id: string) =>
    updateStyle((style) => (id ? { ...style, [INLINE_PHOTO_KEYS.photoId]: id } : withoutInlinePhoto(style)))
  const photo = inline ? photos[inline.photoId] : undefined
  const size = inline && photo ? inlinePhotoSizeIn(block, inline, photo) : null

  return (
    <>
    <Section title="Picture">
      <PhotoUpload onUploaded={choose} />
      <SelectField label="Picture in the story" value={inline?.photoId ?? ''} options={options} onChange={choose} />
      {inline && (
        <>
          <SelectField<InlinePhotoSide> label="Picture side" value={inline.side} options={SIDE_OPTIONS} onChange={(v) => setStyle(INLINE_PHOTO_KEYS.side, v)} />
          <SelectField label="Picture width" value={String(inline.widthPct)} options={WIDTH_OPTIONS} onChange={(v) => setStyle(INLINE_PHOTO_KEYS.width, Number(v))} />
          <SelectField<InlinePhotoShape> label="Crop shape" value={inline.shape} options={SHAPE_OPTIONS} onChange={(v) => setStyle(INLINE_PHOTO_KEYS.shape, v)} />
          {photo && size && <DpiNote photo={photo} widthIn={size.widthIn} heightIn={size.heightIn} />}
          {photo && <PhotoTextFields photo={photo} />}
          <CheckField label="Show caption" checked={inline.showCaption} onChange={(v) => setStyle(INLINE_PHOTO_KEYS.caption, v)} />
          <button type="button" className="btn" onClick={() => choose('')}>Remove picture</button>
        </>
      )}
    </Section>
    <PhotoImageTools block={block} target={{ photoId: inline?.photoId ?? null, use: choose }} />
    </>
  )
}
