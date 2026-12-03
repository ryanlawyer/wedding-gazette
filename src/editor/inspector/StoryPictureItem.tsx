'use client'

import {
  INLINE_PHOTO_SHAPES, INLINE_PHOTO_SIDES, INLINE_PHOTO_WIDTHS, inlinePhotoSizeIn,
  type InlinePhoto, type InlinePhotoShape, type InlinePhotoSide,
} from '@/domain/inlinePhoto'
import type { Photo } from '@/domain/content'
import type { Block } from '@/domain/types'
import { CheckField, Section, SelectField } from './fields'
import { PhotoImageTools } from './ImageTools'
import { DpiNote, PhotoTextFields, PhotoUpload } from './PhotoFields'

const WIDTH_LABELS: Record<number, string> = { 33: 'One third of a column', 50: 'Half a column', 67: 'Two thirds of a column', 100: 'Full column' }
const WIDTH_OPTIONS = INLINE_PHOTO_WIDTHS.map((w) => ({ value: String(w), label: WIDTH_LABELS[w] }))
const SHAPE_LABELS: Record<InlinePhotoShape, string> = { own: "Photo's own shape", square: 'Square', wide: 'Wide (3:2)', tall: 'Tall (2:3)' }
const SHAPE_OPTIONS = INLINE_PHOTO_SHAPES.map((s) => ({ value: s, label: SHAPE_LABELS[s] }))
const SIDE_OPTIONS = INLINE_PHOTO_SIDES.map((s) => ({ value: s, label: s === 'left' ? 'Left' : 'Right' }))

/** "Start of story", then "After paragraph N" for each paragraph, keeping a saved place past the end selectable. */
export function placeOptions(paragraphCount: number, current: number): { value: string; label: string }[] {
  const last = Math.max(paragraphCount, current)
  return [
    { value: '0', label: 'Start of story' },
    ...Array.from({ length: last }, (_, i) => ({ value: String(i + 1), label: `After paragraph ${i + 1}` })),
  ]
}

/** The photo choices: every Photobook photo, plus "No picture" when choosing it removes the picture. */
export function photoOptions(photos: Record<string, Photo>, none: string | null): { value: string; label: string }[] {
  const all = Object.values(photos).map((p) => ({ value: p.id, label: p.caption || `Photo ${p.widthPx}×${p.heightPx}` }))
  return none === null ? all : [{ value: '', label: none }, ...all]
}

interface ItemProps {
  block: Block
  picture: InlinePhoto
  index: number
  count: number
  paragraphCount: number
  photos: Record<string, Photo>
  onChange: (next: InlinePhoto) => void
  onMove: (by: -1 | 1) => void
  onRemove: () => void
}

/** One picture of a story: its photo, place in the text, side, width, crop, caption, and image tools. */
export function StoryPictureItem({ block, picture, index, count, paragraphCount, photos, onChange, onMove, onRemove }: ItemProps) {
  const set = (patch: Partial<InlinePhoto>) => onChange({ ...picture, ...patch })
  const choose = (id: string) => (id ? set({ photoId: id }) : onRemove())
  const photo = photos[picture.photoId]
  const size = photo ? inlinePhotoSizeIn(block, picture, photo) : null
  return (
    <>
      <Section title={count > 1 ? `Picture ${index + 1}` : 'Picture'}>
        <PhotoUpload onUploaded={choose} />
        <SelectField label="Picture in the story" value={picture.photoId} options={photoOptions(photos, 'No picture')} onChange={choose} />
        <SelectField label="Place in text" value={String(picture.after)} options={placeOptions(paragraphCount, picture.after)}
          onChange={(v) => set({ after: Number(v) })} />
        <SelectField<InlinePhotoSide> label="Picture side" value={picture.side} options={SIDE_OPTIONS} onChange={(v) => set({ side: v })} />
        <SelectField label="Picture width" value={String(picture.widthPct)} options={WIDTH_OPTIONS} onChange={(v) => set({ widthPct: Number(v) })} />
        <SelectField<InlinePhotoShape> label="Crop shape" value={picture.shape} options={SHAPE_OPTIONS} onChange={(v) => set({ shape: v })} />
        {photo && size && <DpiNote photo={photo} widthIn={size.widthIn} heightIn={size.heightIn} />}
        {photo && <PhotoTextFields photo={photo} />}
        <CheckField label="Show caption" checked={picture.showCaption} onChange={(v) => set({ showCaption: v })} />
        <div className="flex flex-wrap gap-2">
          {count > 1 && (
            <>
              <button type="button" className="btn" disabled={index === 0} onClick={() => onMove(-1)}>Move up</button>
              <button type="button" className="btn" disabled={index === count - 1} onClick={() => onMove(1)}>Move down</button>
            </>
          )}
          <button type="button" className="btn" onClick={onRemove}>Remove picture</button>
        </div>
      </Section>
      <PhotoImageTools block={block} target={{ photoId: picture.photoId, use: choose }} />
    </>
  )
}
