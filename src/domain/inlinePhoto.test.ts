import { describe, expect, it } from 'vitest'
import { newBlock } from './doc'
import { sequentialIds } from './ids'
import { inlinePhotoOf, inlinePhotoSizeIn, withoutInlinePhoto } from './inlinePhoto'

describe('inline photo on a story box', () => {
  it('reads the picture with defaults, and only from story boxes', () => {
    const story = newBlock('story', { style: { columns: 2, inlinePhotoId: 'ph1' } }, sequentialIds('s'))
    expect(inlinePhotoOf(story)).toEqual({ photoId: 'ph1', side: 'right', widthPct: 50, showCaption: true, shape: 'own' })
    const photoBox = newBlock('photo', { style: { inlinePhotoId: 'ph1' } }, sequentialIds('p'))
    expect(inlinePhotoOf(photoBox)).toBeNull()
  })
  it('removes every picture key and keeps the rest of the style', () => {
    const style = { columns: 2, inlinePhotoId: 'ph1', inlinePhotoSide: 'left', inlinePhotoWidth: 33, inlinePhotoCaption: false, inlinePhotoShape: 'wide' }
    expect(withoutInlinePhoto(style)).toEqual({ columns: 2 })
  })
  it('reads the crop shape and falls back to the photo\'s own shape for unknown values', () => {
    const shapeOf = (v: string | undefined) =>
      inlinePhotoOf(newBlock('story', { style: { inlinePhotoId: 'ph1', inlinePhotoShape: v ?? 5 } }, sequentialIds('s')))?.shape
    expect(shapeOf('square')).toBe('square')
    expect(shapeOf('wide')).toBe('wide')
    expect(shapeOf('tall')).toBe('tall')
    expect(shapeOf('circle')).toBe('own')
    expect(shapeOf(undefined)).toBe('own') // a non-string value
  })
  it('works out the printed size of the picture from the column, width and crop shape', () => {
    const photo = { widthPx: 1200, heightPx: 800 }
    const size = (style: Record<string, string | number>) => {
      const story = newBlock('story', { wIn: 3.16, style: { columns: 2, inlinePhotoId: 'ph1', inlinePhotoWidth: 100, ...style } }, sequentialIds('s'))
      return inlinePhotoSizeIn(story, inlinePhotoOf(story)!, photo)
    }
    expect(size({}).widthIn).toBeCloseTo(1.5)
    expect(size({}).heightIn).toBeCloseTo(1.0) // the photo's own 3:2 shape
    expect(size({ inlinePhotoShape: 'square' }).heightIn).toBeCloseTo(1.5)
    expect(size({ inlinePhotoShape: 'tall' }).heightIn).toBeCloseTo(2.25)
    expect(size({ inlinePhotoWidth: 50 }).widthIn).toBeCloseTo(0.75)
  })
})
