import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { emptyContentMap, type Crossword } from '@/domain/content'
import { addBlock, createDoc, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { useContentStore } from '../contentStore'
import { useEditorStore } from '../store'
import { CrosswordPanel } from './CrosswordPanel'

const cw: Crossword = { id: 'c1', publicationId: 'p', size: 13, symmetric: false, seed: 1, words: [], grid: [], placements: [], unplaced: [] }

beforeEach(() => {
  let doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
  doc = addBlock(doc, 'id-1', newBlock('crossword', { content: { type: 'ref', contentType: 'crossword', contentId: 'c1' } }, sequentialIds('b')))
  useEditorStore.getState().load(doc)
  useContentStore.getState().setAll(doc.id, { ...emptyContentMap(), crosswords: { c1: cw } })
})

describe('CrosswordPanel', () => {
  it('builds a puzzle from the word list', () => {
    render(<CrosswordPanel block={useEditorStore.getState().doc!.pages[0].blocks[0]} />)
    fireEvent.change(screen.getByLabelText(/Words/), { target: { value: 'NICOLE: the bride\nRYAN: the groom\nCAKE: dessert' } })
    fireEvent.click(screen.getByRole('button', { name: 'Build puzzle' }))
    const saved = useContentStore.getState().content.crosswords.c1
    expect(saved.words.map((w) => w.answer)).toEqual(['NICOLE', 'RYAN', 'CAKE'])
    expect(saved.placements.length).toBeGreaterThanOrEqual(2)
  })
})
