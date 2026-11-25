import { describe, expect, it } from 'vitest'
import { newBlock } from './doc'
import { sequentialIds } from './ids'
import { inlinePhotoOf, withoutInlinePhoto } from './inlinePhoto'

describe('inline photo on a story box', () => {
  it('reads the picture with defaults, and only from story boxes', () => {
    const story = newBlock('story', { style: { columns: 2, inlinePhotoId: 'ph1' } }, sequentialIds('s'))
    expect(inlinePhotoOf(story)).toEqual({ photoId: 'ph1', side: 'right', widthPct: 50, showCaption: true })
    const photoBox = newBlock('photo', { style: { inlinePhotoId: 'ph1' } }, sequentialIds('p'))
    expect(inlinePhotoOf(photoBox)).toBeNull()
  })
  it('removes every picture key and keeps the rest of the style', () => {
    const style = { columns: 2, inlinePhotoId: 'ph1', inlinePhotoSide: 'left', inlinePhotoWidth: 33, inlinePhotoCaption: false }
    expect(withoutInlinePhoto(style)).toEqual({ columns: 2 })
  })
})
