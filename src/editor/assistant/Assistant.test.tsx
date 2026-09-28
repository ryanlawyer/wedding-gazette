import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyContentMap, type Article } from '@/domain/content'
import { addBlock, createDoc, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { useContentStore } from '../contentStore'
import { useEditorStore } from '../store'
import { StoryAssistant } from './StoryAssistant'
import { wordsThatFit } from './fit'

const article: Article = {
  id: 'a1', publicationId: 'id-5', sectionKind: 'profile', headline: '', deck: '', byline: '', dateline: '',
  body: '', pullQuote: null, status: 'draft', aiTranscript: [],
}
const draft = { headline: 'Meet the Best Man', deck: 'He kept the rings', byline: 'By Staff', dateline: '', body: 'He did.', pullQuote: null }
const reply = (data: unknown) => new Response(JSON.stringify({ success: true, data }), { status: 200 })

beforeEach(() => {
  let doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
  doc = addBlock(doc, 'id-1', newBlock('story', { content: { type: 'ref', contentType: 'article', contentId: 'a1' } }, sequentialIds('b')))
  useEditorStore.getState().load(doc)
  useContentStore.getState().setAll(doc.id, { ...emptyContentMap(), articles: { a1: article } })
})
afterEach(() => vi.unstubAllGlobals())

describe('StoryAssistant', () => {
  it('interviews, then writes the story into the article', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (String(url).endsWith('/interview') ? reply({ questions: ['Who is he?'] }) : reply(draft))))
    render(<StoryAssistant block={useEditorStore.getState().doc!.pages[0].blocks[0]} />)
    fireEvent.click(screen.getByRole('button', { name: 'Interview me' }))
    fireEvent.change(await screen.findByLabelText('Who is he?'), { target: { value: 'Ryan’s brother' } })
    fireEvent.click(screen.getByRole('button', { name: 'Write it' }))
    await waitFor(() => expect(useContentStore.getState().content.articles.a1.headline).toBe('Meet the Best Man'))
    expect(useContentStore.getState().content.articles.a1.aiTranscript.length).toBeGreaterThan(0)
  })
})

describe('wordsThatFit', () => {
  it('estimates how many body words fit a story box', () => {
    const block = newBlock('story', { wIn: 6, hIn: 5 })
    expect(wordsThatFit(block)).toBeGreaterThan(250)
    expect(wordsThatFit(block)).toBeLessThan(500)
  })
})
