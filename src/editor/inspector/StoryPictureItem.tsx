'use client'

import { useId, useState } from 'react'
import {
  INLINE_PHOTO_SHAPES, INLINE_PHOTO_SIDES, MAX_INLINE_PHOTO_WIDTH, MIN_INLINE_PHOTO_WIDTH, fittedWidthPct, inlinePhotoSizeIn, isSpanning, sidePatch,
  type InlinePhoto, type InlinePhotoShape, type InlinePhotoSide,
} from '@/domain/inlinePhoto'
import type { Photo } from '@/domain/content'
import type { Block } from '@/domain/types'
import { CheckField, Section, SelectField } from './fields'
import { PhotoImageTools } from './ImageTools'
import { DpiNote, PhotoTextFields, PhotoUpload } from './PhotoFields'

const SHAPE_LABELS: Record<InlinePhotoShape, string> = { own: "Photo's own shape", square: 'Square', wide: 'Wide (3:2)', tall: 'Tall (2:3)' }
const SHAPE_OPTIONS = INLINE_PHOTO_SHAPES.map((s) => ({ value: s, label: SHAPE_LABELS[s] }))
const SIDE_LABELS: Record<InlinePhotoSide, string> = { left: 'Left', right: 'Right', span: 'Across all columns' }
const SIDE_OPTIONS = INLINE_PHOTO_SIDES.map((s) => ({ value: s, label: SIDE_LABELS[s] }))
/** Only the first picture may run across all columns, so later pictures choose left or right. */
const FLOAT_OPTIONS = SIDE_OPTIONS.filter((o) => o.value !== 'span')

/** "Start of story", then "After paragraph N" for each paragraph, keeping a saved place past the end selectable. */
export function placeOptions(paragraphCount: number, current: number): { value: string; label: string }[] {
  const last = Math.max(paragraphCount, current)
  return [
    { value: '0', label: 'Start of story' },
    ...Array.from({ length: last }, (_, i) => ({ value: String(i + 1), label: `After paragraph ${i + 1}` })),
  ]
}

const clampSize = (n: number): number => Math.min(MAX_INLINE_PHOTO_WIDTH, Math.max(MIN_INLINE_PHOTO_WIDTH, Math.round(n)))

/** Picture size as a percent of the column (or story width): a slider and a number box that move together, in steps of 1%. */
function SizeField({ value, of, onChange }: { value: number; of: string; onChange: (v: number) => void }) {
  const id = useId()
  const range = { min: MIN_INLINE_PHOTO_WIDTH, max: MAX_INLINE_PHOTO_WIDTH, step: 1 }
  // The number box keeps what is typed, so "75" can pass through "7"; it saves in-range values at once and clamps the rest on blur.
  const [draft, setDraft] = useState<string | null>(null)
  const parse = (raw: string): number | null => { const n = Number(raw); return raw.trim() !== '' && Number.isFinite(n) ? n : null }
  const type = (raw: string) => {
    setDraft(raw)
    const n = parse(raw)
    if (n !== null && n >= range.min && n <= range.max) onChange(clampSize(n))
  }
  const commit = () => {
    const n = draft === null ? null : parse(draft)
    if (n !== null) onChange(clampSize(n))
    setDraft(null)
  }
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="field-label">Picture size (% of the {of})</label>
      <div className="flex items-center gap-2">
        <input id={id} type="range" {...range} value={value} onChange={(e) => onChange(clampSize(Number(e.target.value)))} className="flex-1 accent-ink" />
        <input type="number" aria-label="Picture size (%)" {...range} value={draft ?? String(value)}
          onChange={(e) => type(e.target.value)} onBlur={commit} className="input w-20" />
      </div>
    </div>
  )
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
  /** A change to this picture, made while it showed `photoId`. */
  onChange: (patch: Partial<InlinePhoto>, photoId: string) => void
  onRemove: (photoId: string) => void
  onMove: (by: -1 | 1) => void
}

/** One picture of a story: its photo, place in the text, side, width, crop, caption, and image tools. */
export function StoryPictureItem({ block, picture, index, count, paragraphCount, photos, onChange, onMove, onRemove }: ItemProps) {
  // Each change names the photo the picture showed when it began, so an upload or drawing that finishes after a
  // reorder or removal cannot land on a different picture.
  const shown = picture.photoId
  const set = (patch: Partial<InlinePhoto>) => onChange(patch, shown)
  const choose = (id: string) => (id ? set({ photoId: id }) : onRemove(shown))
  const photo = photos[picture.photoId]
  const size = photo ? inlinePhotoSizeIn(block, picture, photo) : null
  const fitted = photo ? fittedWidthPct(block, picture, photo) : picture.widthPct
  const spans = isSpanning(picture)
  return (
    <>
      <Section title={count > 1 ? `Picture ${index + 1}` : 'Picture'}>
        <PhotoUpload onUploaded={choose} />
        <SelectField label="Picture in the story" value={picture.photoId} options={photoOptions(photos, 'No picture')} onChange={choose} />
        {/* A spanning picture always sits under the byline, so it has no place in the text to choose. */}
        {!spans && (
          <SelectField label="Place in text" value={String(picture.after)} options={placeOptions(paragraphCount, picture.after)}
            onChange={(v) => set({ after: Number(v) })} />
        )}
        <SelectField<InlinePhotoSide> label="Picture side" value={picture.side} options={index === 0 ? SIDE_OPTIONS : FLOAT_OPTIONS} onChange={(v) => set(sidePatch(picture, v))} />
        <SizeField value={picture.widthPct} of={spans ? 'story width' : 'column'} onChange={(v) => set({ widthPct: v })} />
        {fitted < picture.widthPct && (
          <p className="text-xs text-warn" role="status">
            Shown at {fitted}% so the whole picture fits the height of the box{spans ? ' with some text under it' : ''}. Make the box taller to show it bigger.
          </p>
        )}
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
          <button type="button" className="btn" onClick={() => onRemove(shown)}>Remove picture</button>
        </div>
      </Section>
      <PhotoImageTools block={block} target={{ photoId: picture.photoId, use: choose }} />
    </>
  )
}
