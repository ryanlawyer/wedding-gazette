import { describe, expect, it } from 'vitest'
import { emptyContentMap } from '@/domain/content'
import { addBlock, createDoc, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { newInlinePhoto, withInlinePhotos } from '@/domain/inlinePhoto'
import { usedPhotoIds } from './usedPhotos'

describe('usedPhotoIds', () => {
  it('counts pictures inside story boxes as used, old single-picture keys and the list alike', () => {
    let doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
    doc = addBlock(doc, 'id-1', newBlock('story', { style: { inlinePhotoId: 'old' } }, sequentialIds('a')))
    doc = addBlock(doc, 'id-1', newBlock('story', { style: withInlinePhotos({}, [newInlinePhoto('p1'), newInlinePhoto('p2', 2)]) }, sequentialIds('b')))
    doc = addBlock(doc, 'id-1', newBlock('photo', { content: { type: 'ref', contentType: 'photo', contentId: 'boxed' } }, sequentialIds('c')))
    expect([...usedPhotoIds(doc, emptyContentMap())].sort()).toEqual(['boxed', 'old', 'p1', 'p2'])
  })
})
