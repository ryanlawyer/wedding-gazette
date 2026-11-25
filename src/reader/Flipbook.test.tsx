import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { emptyContentMap } from '@/domain/content'
import { createDoc } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { Flipbook } from './Flipbook'

vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })

const doc = createDoc({ slug: 's', title: 'T', pageCount: 2 }, sequentialIds())

const swipe = (el: Element, fromX: number, toX: number, dy = 0) => {
  fireEvent.touchStart(el, { touches: [{ clientX: fromX, clientY: 100 }] })
  fireEvent.touchEnd(el, { changedTouches: [{ clientX: toX, clientY: 100 + dy }] })
}

describe('Flipbook swipe', () => {
  it('turns the page with a horizontal swipe and ignores short or mostly vertical ones', () => {
    render(<Flipbook doc={doc} content={emptyContentMap()} />)
    const page = screen.getByTestId('flipbook-page')
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument()
    swipe(page, 300, 280)
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument()
    swipe(page, 300, 100, 300)
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument()
    swipe(page, 300, 100)
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument()
    swipe(page, 100, 300)
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument()
  })
  it('ignores two-finger touches, so lifting one finger never turns the page', () => {
    render(<Flipbook doc={doc} content={emptyContentMap()} />)
    const page = screen.getByTestId('flipbook-page')
    fireEvent.touchStart(page, { touches: [{ identifier: 0, clientX: 300, clientY: 100 }, { identifier: 1, clientX: 100, clientY: 100 }] })
    fireEvent.touchEnd(page, { changedTouches: [{ identifier: 1, clientX: 100, clientY: 100 }] })
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument()
  })
  it('cancels a swipe when a second finger touches anywhere on the screen', () => {
    render(<Flipbook doc={doc} content={emptyContentMap()} />)
    const page = screen.getByTestId('flipbook-page')
    fireEvent.touchStart(page, { touches: [{ identifier: 0, clientX: 300, clientY: 100 }] })
    fireEvent.touchStart(document.body, { touches: [{ identifier: 0, clientX: 300, clientY: 100 }, { identifier: 1, clientX: 5, clientY: 5 }] })
    fireEvent.touchEnd(page, { changedTouches: [{ identifier: 0, clientX: 100, clientY: 100 }] })
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument()
  })
})
