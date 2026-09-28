import { fireEvent, render, screen } from '@testing-library/react'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { addBlock, createDoc, newBlock, updateBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { Canvas } from './Canvas'
import { useEditorStore } from './store'

beforeAll(() => {
  // jsdom lacks ResizeObserver, which react-moveable uses to track its target.
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver
})

beforeEach(() => {
  let doc = createDoc({ slug: 's', title: 'T' }, sequentialIds())
  doc = addBlock(doc, 'id-1', newBlock('headline', { xIn: 2, yIn: 3 }, sequentialIds('b')))
  useEditorStore.getState().load(doc)
})

describe('Canvas', () => {
  it('draws the page at true size for the zoom and positions blocks in inches', () => {
    useEditorStore.getState().setZoom(0.5)
    render(<Canvas />)
    expect(screen.getByTestId('page-surface')).toHaveStyle({ width: `${11 * 48}px`, height: `${17 * 48}px` })
    expect(screen.getByTestId('block-b-1')).toHaveStyle({ left: '96px', top: '144px' })
  })
  it('selects a block on mousedown and shows the transform handles', () => {
    const { container } = render(<Canvas />)
    fireEvent.mouseDown(screen.getByTestId('block-b-1'))
    expect(useEditorStore.getState().selectedBlockId).toBe('b-1')
    expect(container.ownerDocument.querySelector('.moveable-control-box')).not.toBeNull()
  })
  it('hides handles for a locked block and deselects on empty canvas click', () => {
    useEditorStore.getState().apply((d) => updateBlock(d, 'b-1', { locked: true }))
    useEditorStore.getState().select('b-1')
    const { container } = render(<Canvas />)
    expect(container.ownerDocument.querySelector('.moveable-control-box')).toBeNull()
    fireEvent.mouseDown(screen.getByTestId('canvas'))
    expect(useEditorStore.getState().selectedBlockId).toBeNull()
  })
  it('renders nothing before a doc is loaded', () => {
    useEditorStore.setState({ doc: null, currentPageId: null })
    const { container } = render(<Canvas />)
    expect(container).toBeEmptyDOMElement()
  })
})
