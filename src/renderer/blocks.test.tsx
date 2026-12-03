import { cleanup, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { emptyContentMap, type Article, type Photo } from '@/domain/content'
import { addBlock, createDoc, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { applyPreset } from '@/domain/themes'
import { newInlinePhoto, withInlinePhotos } from '@/domain/inlinePhoto'
import type { PublicationDoc } from '@/domain/types'
import { PageSurface } from './PageSurface'
import { PageView } from './PageView'
import { RenderProvider } from './RenderContext'

const article: Article = {
  id: 'a1', publicationId: 'p', sectionKind: 'front-page-lead', headline: 'Ryan to Nicole: I Do', deck: 'The pair who met at a party',
  byline: 'By a Staff Writer', dateline: '', body: 'First paragraph.\n\nSecond paragraph.', pullQuote: 'Best decision ever', status: 'draft', aiTranscript: [],
}

const photo: Photo = {
  id: 'ph1', publicationId: 'p', originalKey: 'k', mime: 'image/jpeg', widthPx: 800, heightPx: 600,
  caption: 'The first dance', credit: 'Aunt May', variants: {}, treatment: 'halftone',
}

function renderPage(blocks: ReturnType<typeof newBlock>[], mode: 'edit' | 'read' = 'read') {
  let doc: PublicationDoc = { ...createDoc({ slug: 's', title: 'T', mastheadText: 'The Daily Vow' }, sequentialIds()), brief: { weddingDate: 'Saturday, June 6', town: 'Asheville, N.C.' } }
  for (const b of blocks) doc = addBlock(doc, doc.pages[0].id, b)
  const content = { ...emptyContentMap(), articles: { a1: article }, photos: { ph1: photo } }
  render(
    <RenderProvider value={{ doc, content, mode, photoSrc: (p, v) => `/photos/${p.id}/${v}` }}>
      <PageView page={doc.pages[0]} scale={96} />
    </RenderProvider>,
  )
}

describe('block renderers', () => {
  it('renders a story from its article: headline, deck, byline, paragraphs', () => {
    renderPage([newBlock('story', { content: { type: 'ref', contentType: 'article', contentId: 'a1' } }, sequentialIds('s'))])
    expect(screen.getByRole('heading', { name: 'Ryan to Nicole: I Do' })).toBeInTheDocument()
    expect(screen.getByText('The pair who met at a party')).toBeInTheDocument()
    expect(screen.getByText('Second paragraph.')).toBeInTheDocument()
  })
  it('keeps the photo\'s own shape by default and crops to a set shape on request', () => {
    const render = (shape?: string) => {
      const style = { columns: 2, inlinePhotoId: 'ph1', ...(shape ? { inlinePhotoShape: shape } : {}) }
      renderPage([newBlock('story', { style, hIn: 6, content: { type: 'ref', contentType: 'article', contentId: 'a1' } }, sequentialIds('s'))])
      return screen.getByTestId('inline-photo').querySelector('.gz-photo-frame') as HTMLElement
    }
    expect(render().style.aspectRatio).toBe('')
    cleanup()
    const wide = render('wide')
    expect(wide.style.aspectRatio).toBe('3 / 2')
    expect(wide).toHaveClass('gz-inline-cropped')
    cleanup()
    expect(render('tall').style.aspectRatio).toBe('2 / 3')
    cleanup()
    expect(render('square').style.aspectRatio).toBe('1 / 1')
  })
  it('floats a picture inside a story, before the body text, with its treatment and caption', () => {
    const style = { columns: 2, inlinePhotoId: 'ph1', inlinePhotoSide: 'left', inlinePhotoWidth: 67 }
    renderPage([newBlock('story', { style, hIn: 6, content: { type: 'ref', contentType: 'article', contentId: 'a1' } }, sequentialIds('s'))])
    const figure = screen.getByTestId('inline-photo')
    expect(figure).toHaveClass('gz-inline-photo', 'gz-inline-left')
    expect(figure.style.width).toBe('67%')
    expect(figure.querySelector('.gz-treat-halftone img')).toHaveAttribute('src', '/photos/ph1/preview')
    expect(figure).toHaveTextContent('The first dance')
    // The picture comes before the first paragraph, so the body text wraps around it.
    const story = figure.closest('.gz-story')!
    expect(story.contains(screen.getByText('First paragraph.'))).toBe(true)
    expect(figure.compareDocumentPosition(screen.getByText('First paragraph.')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
  it('floats two pictures at their own places in the text', () => {
    const style = withInlinePhotos({ columns: 2 }, [
      { ...newInlinePhoto('ph1', 0), side: 'left' },
      { ...newInlinePhoto('ph1', 1), side: 'right', widthPct: 33 },
    ])
    renderPage([newBlock('story', { style, hIn: 6, content: { type: 'ref', contentType: 'article', contentId: 'a1' } }, sequentialIds('s'))])
    const [start, after1] = screen.getAllByTestId('inline-photo')
    expect(start).toHaveClass('gz-inline-left')
    expect(after1).toHaveClass('gz-inline-right')
    expect(after1.style.width).toBe('33%')
    const first = screen.getByText('First paragraph.')
    const second = screen.getByText('Second paragraph.')
    // Start of story: before paragraph 1. After paragraph 1: between paragraphs 1 and 2.
    expect(start.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(first.compareDocumentPosition(after1) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(after1.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
  it('scales a picture down so it never runs past the bottom of a short box', () => {
    const style = withInlinePhotos({ columns: 2 }, [{ ...newInlinePhoto('ph1'), widthPct: 100, showCaption: false }])
    // 3in wide, 1in tall: a 1.42in column holds a 4:3 photo only 0.85 * 4/3 / 1.42 = 79% wide.
    renderPage([newBlock('story', { style, wIn: 3, hIn: 1, content: { type: 'ref', contentType: 'article', contentId: 'a1' } }, sequentialIds('s'))])
    expect(screen.getByTestId('inline-photo').style.width).toBe('79%')
  })
  it('caps each picture by the column height left under the headline, at the photo shape', () => {
    const style = withInlinePhotos({ columns: 2 }, [{ ...newInlinePhoto('ph1'), showCaption: false }])
    renderPage([newBlock('story', { style, hIn: 6, content: { type: 'ref', contentType: 'article', contentId: 'a1' } }, sequentialIds('s'))])
    // The photo is 800x600, so the width may be at most 4/3 of the free height.
    expect(screen.getByTestId('inline-photo').style.maxWidth).toBe('calc((var(--gz-room, 1000in) - 0.7em) * 1.3333)')
  })
  it('draws a spanning picture at the top, across the story width, capped by the room under the header', () => {
    const style = withInlinePhotos({ columns: 3 }, [
      { ...newInlinePhoto('ph1', 1), side: 'left' },
      { ...newInlinePhoto('ph1', 2), side: 'span', widthPct: 90, showCaption: false },
    ])
    renderPage([newBlock('story', { style, hIn: 8, content: { type: 'ref', contentType: 'article', contentId: 'a1' } }, sequentialIds('s'))])
    const [span, floated] = screen.getAllByTestId('inline-photo')
    expect(span).toHaveClass('gz-inline-photo', 'gz-inline-span')
    expect(span).toHaveAttribute('data-inline-index', '1')
    expect(span.style.width).toBe('90%')
    expect(span.style.maxWidth).toBe('calc((var(--gz-head-room, 1000in) - 4.6em) * 1.3333)')
    // Its saved place in the text is ignored: it sits before the first paragraph, the floated one after it.
    const first = screen.getByText('First paragraph.')
    expect(span.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(first.compareDocumentPosition(floated) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
  it('puts a picture placed past the last paragraph at the end of the story', () => {
    const style = withInlinePhotos({ columns: 2 }, [newInlinePhoto('ph1', 9)])
    renderPage([newBlock('story', { style, hIn: 6, content: { type: 'ref', contentType: 'article', contentId: 'a1' } }, sequentialIds('s'))])
    const figure = screen.getByTestId('inline-photo')
    expect(screen.getByText('Second paragraph.').compareDocumentPosition(figure) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
  it('renders the masthead name and folio from the paper', () => {
    renderPage([newBlock('masthead', {}, sequentialIds('m'))])
    expect(screen.getByText('The Daily Vow')).toBeInTheDocument()
    expect(screen.getByText(/Saturday, June 6/)).toBeInTheDocument()
  })
  it('shows an editing placeholder in the editor only', () => {
    renderPage([newBlock('story', {}, sequentialIds('s'))], 'edit')
    expect(screen.getByText(/Choose or write a story/)).toBeInTheDocument()
    cleanup()
    renderPage([newBlock('story', {}, sequentialIds('s'))], 'read')
    expect(screen.queryByText(/Choose or write a story/)).toBeNull()
  })
})

describe('PageSurface theme', () => {
  it('exposes the era and theme variables on the page root', () => {
    const doc = applyPreset(createDoc({ slug: 's', title: 'T' }, sequentialIds()), 'weekly-1950')
    render(<PageSurface widthIn={11} heightIn={17} bleedIn={0.125} safeIn={0.375} scale={96} theme={doc.theme} background="paper" />)
    const el = screen.getByTestId('page-surface')
    expect(el).toHaveAttribute('data-era', 'weekly-1950')
    expect(el.style.getPropertyValue('--gz-font-masthead')).toMatch(/Ultra/)
  })
})
