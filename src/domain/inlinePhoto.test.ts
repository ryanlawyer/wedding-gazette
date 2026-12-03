import { describe, expect, it } from 'vitest'
import { newBlock } from './doc'
import { sequentialIds } from './ids'
import {
  INLINE_PHOTOS_KEY, fittedWidthPct, inlinePhotosOf, inlinePhotoSizeIn, newInlinePhoto, sidePatch, storyParagraphs, withInlinePhotos, withoutInlinePhoto,
} from './inlinePhoto'
import type { StyleValue } from './types'

const story = (style: Record<string, StyleValue>, wIn?: number, hIn?: number) =>
  newBlock('story', { style, ...(wIn ? { wIn } : {}), ...(hIn ? { hIn } : {}) }, sequentialIds('s'))
const listStyle = (list: unknown) => ({ columns: 2, [INLINE_PHOTOS_KEY]: JSON.stringify(list) })

describe('pictures in a story box', () => {
  it('reads a story saved with the old single-picture keys, with defaults, and only from story boxes', () => {
    expect(inlinePhotosOf(story({ columns: 2, inlinePhotoId: 'ph1' })))
      .toEqual([{ photoId: 'ph1', side: 'right', widthPct: 50, showCaption: true, shape: 'own', after: 0 }])
    const old = story({ inlinePhotoId: 'ph1', inlinePhotoSide: 'left', inlinePhotoWidth: 67, inlinePhotoCaption: false, inlinePhotoShape: 'wide' })
    expect(inlinePhotosOf(old)).toEqual([{ photoId: 'ph1', side: 'left', widthPct: 67, showCaption: false, shape: 'wide', after: 0 }])
    expect(inlinePhotosOf(newBlock('photo', { style: { inlinePhotoId: 'ph1' } }, sequentialIds('p')))).toEqual([])
    expect(inlinePhotosOf(story({ columns: 2 }))).toEqual([])
  })
  it('reads the list shape, in order, each picture with its own place in the text', () => {
    const block = story(listStyle([
      { photoId: 'ph1', side: 'left', widthPct: 33, showCaption: true, shape: 'square', after: 0 },
      { photoId: 'ph2', side: 'right', widthPct: 100, showCaption: false, shape: 'tall', after: 3 },
    ]))
    expect(inlinePhotosOf(block).map((p) => [p.photoId, p.side, p.widthPct, p.shape, p.after])).toEqual([
      ['ph1', 'left', 33, 'square', 0], ['ph2', 'right', 100, 'tall', 3],
    ])
  })
  it('keeps at most four pictures', () => {
    const list = ['a', 'b', 'c', 'd', 'e'].map((id) => newInlinePhoto(id))
    expect(inlinePhotosOf(story(listStyle(list))).map((p) => p.photoId)).toEqual(['a', 'b', 'c', 'd'])
    expect(JSON.parse(String(withInlinePhotos({}, list)[INLINE_PHOTOS_KEY]))).toHaveLength(4)
  })
  it('drops bad entries and fixes bad values instead of failing', () => {
    expect(inlinePhotosOf(story({ [INLINE_PHOTOS_KEY]: 'not json' }))).toEqual([])
    expect(inlinePhotosOf(story({ [INLINE_PHOTOS_KEY]: '{"photoId":"ph1"}' }))).toEqual([])
    const list = [null, 5, [], { photoId: '' }, { side: 'left' },
      { photoId: 'ph1', side: 'up', widthPct: 500, showCaption: 'no', shape: 'circle', after: -2 },
      { photoId: 'ph2', widthPct: 'wide', after: 2.6 }]
    expect(inlinePhotosOf(story(listStyle(list)))).toEqual([
      { photoId: 'ph1', side: 'right', widthPct: 100, showCaption: true, shape: 'own', after: 0 },
      { photoId: 'ph2', side: 'right', widthPct: 50, showCaption: true, shape: 'own', after: 3 },
    ])
  })
  it('the list wins over old keys, and writing the list removes the old keys', () => {
    const both = story({ inlinePhotoId: 'old', ...listStyle([newInlinePhoto('new')]) })
    expect(inlinePhotosOf(both).map((p) => p.photoId)).toEqual(['new'])
    const written = withInlinePhotos({ columns: 2, inlinePhotoId: 'old', inlinePhotoSide: 'left' }, [newInlinePhoto('ph1', 2)])
    expect(Object.keys(written).sort()).toEqual(['columns', INLINE_PHOTOS_KEY])
    expect(inlinePhotosOf(story(written))).toEqual([newInlinePhoto('ph1', 2)])
    expect(withInlinePhotos(written, [])).toEqual({ columns: 2 })
  })
  it('removes every picture key and keeps the rest of the style', () => {
    const style = { columns: 2, inlinePhotoId: 'ph1', inlinePhotoSide: 'left', inlinePhotoWidth: 33, inlinePhotoCaption: false, inlinePhotoShape: 'wide', [INLINE_PHOTOS_KEY]: '[]' }
    expect(withoutInlinePhoto(style)).toEqual({ columns: 2 })
  })
  it('splits a story body into paragraphs at blank lines', () => {
    expect(storyParagraphs('One.\n\nTwo.\n \nThree.\n\n\n')).toEqual(['One.', 'Two.', 'Three.'])
  })
  it('works out the printed size of a picture from the column, width and crop shape', () => {
    const photo = { widthPx: 1200, heightPx: 800 }
    const size = (patch: Partial<ReturnType<typeof newInlinePhoto>>) =>
      inlinePhotoSizeIn(story({ columns: 2 }, 3.16, 8), { ...newInlinePhoto('ph1'), widthPct: 100, ...patch }, photo)
    expect(size({}).widthIn).toBeCloseTo(1.5)
    expect(size({}).heightIn).toBeCloseTo(1.0) // the photo's own 3:2 shape
    expect(size({ shape: 'square' }).heightIn).toBeCloseTo(1.5)
    expect(size({ shape: 'tall' }).heightIn).toBeCloseTo(2.25)
    expect(size({ widthPct: 50 }).widthIn).toBeCloseTo(0.75)
  })
  it('keeps any whole size from 20% to 100%, old fixed sizes included', () => {
    const sizeOf = (widthPct: unknown) => inlinePhotosOf(story(listStyle([{ photoId: 'ph1', widthPct }])))[0].widthPct
    expect([33, 50, 67, 100, 42, 20].map(sizeOf)).toEqual([33, 50, 67, 100, 42, 20])
    expect([42.6, 5, 150].map(sizeOf)).toEqual([43, 20, 100])
    expect(inlinePhotosOf(story({ inlinePhotoId: 'ph1', inlinePhotoWidth: 67 }))[0].widthPct).toBe(67)
  })
  it('scales a picture down when it would be taller than the box, and never up', () => {
    const tall = { widthPx: 600, heightPx: 1200 } // 1:2, so a full 1.5in column would be 3in tall
    const pic = { ...newInlinePhoto('ph1'), widthPct: 100, showCaption: false }
    expect(fittedWidthPct(story({ columns: 2 }, 3.16, 8), pic, tall)).toBe(100)
    // A 2in box leaves 1.85in: 1.85 * 0.5 / 1.5 = 61%.
    const short = story({ columns: 2 }, 3.16, 2)
    expect(fittedWidthPct(short, pic, tall)).toBe(61)
    expect(inlinePhotoSizeIn(short, pic, tall).heightIn).toBeLessThanOrEqual(1.85)
    // With a caption it keeps more room free; a crop shape changes the height it needs.
    expect(fittedWidthPct(short, { ...pic, showCaption: true }, tall)).toBe(50)
    expect(fittedWidthPct(short, { ...pic, shape: 'wide' }, tall)).toBe(100)
    expect(fittedWidthPct(short, { ...pic, widthPct: 40 }, tall)).toBe(40)
  })

  it('reads and keeps the across-all-columns side, and an old paper without it stays as it was', () => {
    const block = story(listStyle([{ photoId: 'ph1', side: 'span', widthPct: 80 }, { photoId: 'ph2', side: 'left' }, { photoId: 'ph3' }]))
    expect(inlinePhotosOf(block).map((p) => p.side)).toEqual(['span', 'left', 'right'])
    // Only the first picture may span; a later one reads as a right float.
    const second = story(listStyle([{ photoId: 'ph1' }, { photoId: 'ph2', side: 'span' }]))
    expect(inlinePhotosOf(second).map((p) => p.side)).toEqual(['right', 'right'])
    const saved = withInlinePhotos({}, inlinePhotosOf(block))
    expect(inlinePhotosOf(story(saved))[0]).toMatchObject({ side: 'span', widthPct: 80 })
  })
  it('resets the size when a picture moves into or out of the full story width', () => {
    const floated = { ...newInlinePhoto('ph1'), widthPct: 40 }
    expect(sidePatch(floated, 'span')).toEqual({ side: 'span', widthPct: 100 })
    expect(sidePatch(floated, 'left')).toEqual({ side: 'left' })
    const spanning = { ...floated, side: 'span' as const, widthPct: 70 }
    expect(sidePatch(spanning, 'right')).toEqual({ side: 'right', widthPct: 50 })
    expect(sidePatch(spanning, 'span')).toEqual({ side: 'span' })
  })
  it('sizes a spanning picture on the full story width, leaving room for a few text lines under it', () => {
    const photo = { widthPx: 1200, heightPx: 800 } // 3:2
    const pic = { ...newInlinePhoto('ph1'), side: 'span' as const, widthPct: 100, showCaption: false }
    // A tall 3-column, 6in story: full width, 6in wide and 4in tall.
    const roomy = story({ columns: 3 }, 6, 8)
    expect(fittedWidthPct(roomy, pic, photo)).toBe(100)
    expect(inlinePhotoSizeIn(roomy, pic, photo).widthIn).toBeCloseTo(6)
    expect(inlinePhotoSizeIn(roomy, pic, photo).heightIn).toBeCloseTo(4)
    // A 3in box keeps 0.15in for margins and 0.5in for text: 2.35 * 1.5 / 6 = 58%.
    const short = story({ columns: 3 }, 6, 3)
    expect(fittedWidthPct(short, pic, photo)).toBe(58)
    expect(inlinePhotoSizeIn(short, pic, photo).heightIn).toBeLessThanOrEqual(2.35)
  })
})
