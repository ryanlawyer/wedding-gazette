import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { createDoc } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { useEditorStore } from './store'
import { Toolbar } from './Toolbar'

beforeEach(() => useEditorStore.getState().load(createDoc({ slug: 's', title: 'T' }, sequentialIds())))

const addToPage = (name: string) =>
  fireEvent.click(within(screen.getByRole('group', { name: 'Add to page' })).getByRole('button', { name }))

describe('Toolbar', () => {
  it('adds a block of the chosen kind to the current page and selects it', () => {
    render(<Toolbar />)
    addToPage('Headline')
    const s = useEditorStore.getState()
    expect(s.doc!.pages[0].blocks).toHaveLength(1)
    expect(s.doc!.pages[0].blocks[0].kind).toBe('headline')
    expect(s.selectedBlockId).toBe(s.doc!.pages[0].blocks[0].id)
  })
  it('offers a button for every kind of box', () => {
    render(<Toolbar />)
    const labels = within(screen.getByRole('group', { name: 'Add to page' })).getAllByRole('button').map((b) => b.textContent)
    expect(labels).toEqual(['Story', 'Headline', 'Photo', 'Ad', 'Extra', 'Crossword', 'Rule', 'Masthead', 'Pull quote'])
  })
  it('changes zoom and exposes undo/redo state', () => {
    render(<Toolbar />)
    fireEvent.change(screen.getByLabelText('Zoom'), { target: { value: '1' } })
    expect(useEditorStore.getState().zoom).toBe(1)
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled()
    addToPage('Ad')
    expect(screen.getByRole('button', { name: 'Undo' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(useEditorStore.getState().doc!.pages[0].blocks).toHaveLength(0)
  })
  it('offers Plan the whole paper', () => {
    render(<Toolbar />)
    expect(screen.getByRole('button', { name: 'Plan the whole paper' })).toBeInTheDocument()
  })
  it('shows the save state', () => {
    render(<Toolbar />)
    expect(screen.getByTestId('save-state')).toHaveTextContent('Saved')
    addToPage('Ad')
    expect(screen.getByTestId('save-state')).toHaveTextContent('Unsaved changes')
  })
})

describe('Toolbar focus', () => {
  it('releases focus after changing zoom so arrow keys move the block instead of the dropdown', () => {
    render(<Toolbar />)
    const select = screen.getByLabelText('Zoom')
    select.focus()
    fireEvent.change(select, { target: { value: '1' } })
    expect(document.activeElement).not.toBe(select)
  })
})
