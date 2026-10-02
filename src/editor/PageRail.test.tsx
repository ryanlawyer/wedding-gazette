import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { addBlock, createDoc, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { PageRail } from './PageRail'
import { useEditorStore } from './store'

beforeEach(() => useEditorStore.getState().load(createDoc({ slug: 's', title: 'T' }, sequentialIds())))

describe('PageRail', () => {
  it('lists pages, selects, adds, and warns when not a multiple of 4', () => {
    render(<PageRail />)
    expect(screen.getAllByRole('button', { name: /^Page \d+$/ })).toHaveLength(4)
    expect(screen.queryByText(/multiple of 4/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Page 3' }))
    expect(useEditorStore.getState().currentPageId).toBe('id-3')
    fireEvent.click(screen.getByRole('button', { name: '+ Add page' }))
    expect(useEditorStore.getState().doc!.pages).toHaveLength(5)
    expect(screen.getByText(/multiple of 4/)).toBeInTheDocument()
  })
  it('draws each page as boxes labelled by kind and marks the current page', () => {
    useEditorStore.getState().apply((d) => addBlock(d, 'id-1', newBlock('headline')))
    render(<PageRail />)
    const first = screen.getByRole('button', { name: 'Page 1' })
    expect(first).toHaveTextContent('headline')
    expect(first).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: 'Page 2' })).not.toHaveAttribute('aria-current')
  })
  it('offers Auto-fill this page under the layout picker', () => {
    render(<PageRail />)
    expect(screen.getByRole('button', { name: 'Auto-fill this page' })).toBeInTheDocument()
  })
  it('offers Polish this page and New layouts next to Auto-fill', () => {
    render(<PageRail />)
    expect(screen.getByRole('button', { name: 'Polish this page' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'New layouts' })).toBeInTheDocument()
  })
  it('shows names as "n · Name", keeps "Page n" accessible names, and renames the current page', () => {
    render(<PageRail />)
    fireEvent.click(screen.getByRole('button', { name: 'Page 2' }))
    const field = screen.getByRole('textbox', { name: 'Page name' })
    fireEvent.change(field, { target: { value: '  Our story ' } })
    fireEvent.blur(field)
    expect(useEditorStore.getState().doc!.pages[1].name).toBe('Our story')
    expect(screen.getByRole('button', { name: 'Page 2' })).toHaveTextContent('2 · Our story')
    expect(screen.getByRole('button', { name: 'Page 1' })).toHaveTextContent('Page 1')
    act(() => useEditorStore.getState().undo())
    expect(screen.getByRole('button', { name: 'Page 2' })).toHaveTextContent('Page 2')
    expect(screen.getByRole('textbox', { name: 'Page name' })).toHaveValue('')
  })
  it('moves the current page and deletes it only after the inline confirm', () => {
    render(<PageRail />)
    fireEvent.click(screen.getByRole('button', { name: 'Page 2' }))
    fireEvent.click(screen.getByRole('button', { name: 'Move page down' }))
    expect(useEditorStore.getState().doc!.pages.map((p) => p.id)).toEqual(['id-1', 'id-3', 'id-2', 'id-4'])
    fireEvent.click(screen.getByRole('button', { name: 'Delete page' }))
    expect(useEditorStore.getState().doc!.pages).toHaveLength(4)
    const confirm = screen.getByRole('group', { name: 'Confirm delete' })
    fireEvent.click(within(confirm).getByRole('button', { name: 'Cancel' }))
    expect(useEditorStore.getState().doc!.pages).toHaveLength(4)
    fireEvent.click(screen.getByRole('button', { name: 'Delete page' }))
    fireEvent.click(within(screen.getByRole('group', { name: 'Confirm delete' })).getByRole('button', { name: /Delete page 3/ }))
    expect(useEditorStore.getState().doc!.pages).toHaveLength(3)
  })
})
