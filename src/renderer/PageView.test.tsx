import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { addBlock, createDoc, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { PageView } from './PageView'

describe('PageView', () => {
  it('positions blocks in px from inches and renders text content', () => {
    let doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
    doc = addBlock(doc, 'id-1', newBlock('headline', { xIn: 1, yIn: 2, wIn: 3, hIn: 0.5, rotationDeg: 5, content: { type: 'text', text: 'Big News' } }, sequentialIds('b')))
    doc = addBlock(doc, 'id-1', newBlock('photo', {}, sequentialIds('c')))
    const onSelect = vi.fn()
    render(<PageView page={doc.pages[0]} scale={96} onSelect={onSelect} selectedBlockId="c-1" />)
    const el = screen.getByTestId('block-b-1')
    expect(el).toHaveStyle({ left: '96px', top: '192px', width: '288px', height: '48px', zIndex: '1' })
    expect(el.style.transform).toContain('rotate(5deg)')
    expect(screen.getByText('Big News')).toBeInTheDocument()
    expect(screen.getByTestId('block-c-1')).toHaveAttribute('data-selected', 'true')
    expect(screen.getByTestId('block-b-1')).toHaveAttribute('data-selected', 'false')
    fireEvent.mouseDown(el)
    expect(onSelect).toHaveBeenCalledWith('b-1')
  })
  it('renders blocks in z order and calls registerRef with each element', () => {
    let doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
    doc = addBlock(doc, 'id-1', newBlock('ad', {}, sequentialIds('a')))
    doc = addBlock(doc, 'id-1', newBlock('ad', {}, sequentialIds('b')))
    const page = { ...doc.pages[0], blocks: [...doc.pages[0].blocks].reverse() }
    const registerRef = vi.fn()
    const { container } = render(<PageView page={page} scale={96} registerRef={registerRef} />)
    expect([...container.querySelectorAll('[data-block-id]')].map((e) => e.getAttribute('data-block-id'))).toEqual(['a-1', 'b-1'])
    expect(registerRef).toHaveBeenCalledWith('a-1', expect.any(HTMLElement))
  })
})
