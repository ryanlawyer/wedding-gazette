import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyContentMap, type Article } from '@/domain/content'
import { addBlock, createDoc, findBlock, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { useContentStore } from '../contentStore'
import { useEditorStore } from '../store'
import { Inspector } from './Inspector'

const created: Article = {
  id: 'a9', publicationId: 'id-5', sectionKind: 'front-page-lead', headline: '', deck: '', byline: '', dateline: '',
  body: '', pullQuote: null, status: 'draft', aiTranscript: [],
}

beforeEach(() => {
  let doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
  doc = addBlock(doc, 'id-1', newBlock('story', {}, sequentialIds('b')))
  useEditorStore.getState().load(doc)
  useEditorStore.getState().select('b-1')
  useContentStore.getState().setAll(doc.id, emptyContentMap())
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ success: true, data: created }), { status: 201 })))
})
afterEach(() => vi.unstubAllGlobals())

describe('Inspector', () => {
  it('tells you to select a block when nothing is selected', () => {
    useEditorStore.getState().select(null)
    render(<Inspector />)
    expect(screen.getByText(/Select a block/)).toBeInTheDocument()
  })
  it('creates a story for an empty story block, links it, and edits its headline', async () => {
    render(<Inspector />)
    fireEvent.click(screen.getByRole('button', { name: 'New story' }))
    await waitFor(() => expect(findBlock(useEditorStore.getState().doc!, 'b-1')!.block.content).toEqual({ type: 'ref', contentType: 'article', contentId: 'a9' }))
    fireEvent.change(await screen.findByLabelText('Headline'), { target: { value: 'Ryan to Nicole: I Do' } })
    expect(useContentStore.getState().content.articles.a9.headline).toBe('Ryan to Nicole: I Do')
  })
  it('edits position in inches', () => {
    render(<Inspector />)
    fireEvent.change(screen.getByLabelText('X (in)'), { target: { value: '2.5' } })
    expect(findBlock(useEditorStore.getState().doc!, 'b-1')!.block.xIn).toBe(2.5)
  })
})
