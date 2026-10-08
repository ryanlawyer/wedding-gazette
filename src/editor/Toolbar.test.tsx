import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createDoc } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { CANVAS_ID } from './Canvas'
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

describe('Toolbar fit page', () => {
  let canvas: HTMLDivElement
  beforeEach(() => {
    canvas = document.createElement('div')
    canvas.id = CANVAS_ID
    Object.defineProperty(canvas, 'clientWidth', { value: 1200, configurable: true })
    Object.defineProperty(canvas, 'clientHeight', { value: 1000, configurable: true })
    document.body.append(canvas)
  })
  afterEach(() => canvas.remove())

  it('zooms so the whole page, bleed included, fits the visible canvas, and the select shows it', () => {
    render(<Toolbar />)
    fireEvent.change(screen.getByLabelText('Zoom'), { target: { value: 'fit' } })
    // 1000px tall minus 64px padding each side and the 28px page strip leaves 844px for 17in + 2 x 0.125in bleed at 96 dpi.
    const zoom = useEditorStore.getState().zoom
    expect(zoom).toBeCloseTo(844 / (17.25 * 96), 4)
    expect(screen.getByLabelText('Zoom')).toHaveValue(String(zoom))
    expect(screen.getByRole('option', { name: `${Math.round(zoom * 100)}%` })).toBeInTheDocument()
  })
  it('never fits beyond the zoom limits', () => {
    Object.defineProperty(canvas, 'clientHeight', { value: 100, configurable: true })
    render(<Toolbar />)
    fireEvent.change(screen.getByLabelText('Zoom'), { target: { value: 'fit' } })
    expect(useEditorStore.getState().zoom).toBe(0.25)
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

describe('Toolbar photobook', () => {
  it('opens and closes the Photobook', () => {
    render(<Toolbar />)
    fireEvent.click(screen.getByRole('button', { name: 'Photobook' }))
    expect(screen.getByRole('dialog', { name: 'Photobook' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog', { name: 'Photobook' })).toBeNull()
  })
})

describe('Toolbar remote change notice', () => {
  it('shows nothing unless the paper changed elsewhere', () => {
    render(<Toolbar />)
    expect(screen.queryByTestId('remote-change')).toBeNull()
  })
  it('shows the notice with its own Reload button', () => {
    render(<Toolbar remoteChanged />)
    const notice = screen.getByTestId('remote-change')
    expect(notice).toHaveTextContent('This paper was changed elsewhere')
    expect(notice).not.toHaveTextContent('unsaved')
    expect(within(notice).getByRole('button', { name: 'Reload to see changes' })).toBeInTheDocument()
  })
  it('warns that reloading discards unsaved edits', () => {
    useEditorStore.setState({ dirty: true })
    render(<Toolbar remoteChanged />)
    expect(screen.getByTestId('remote-change')).toHaveTextContent('Reloading discards your unsaved edits')
  })
  it('leaves the conflict message and button alone when a save already hit the conflict', () => {
    useEditorStore.setState({ saveState: 'conflict' })
    render(<Toolbar remoteChanged />)
    expect(screen.queryByTestId('remote-change')).toBeNull()
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
  })
})
