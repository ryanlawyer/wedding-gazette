import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { createDoc } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { useEditorStore } from '../store'
import { PhoneEditor } from './PhoneEditor'

beforeEach(() => useEditorStore.getState().load(createDoc({ slug: 's', title: 'Our Paper' }, sequentialIds())))

const bar = () => screen.getByRole('navigation', { name: 'Editor tools' })
const open = (name: string) => fireEvent.click(within(bar()).getByRole('button', { name }))

describe('PhoneEditor', () => {
  it('shows the title, undo and redo, and the four tools', () => {
    render(<PhoneEditor />)
    expect(screen.getByText('Our Paper')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled()
    expect(within(bar()).getAllByRole('button').map((b) => b.textContent)).toEqual(['Pages', 'Add', 'Edit', 'More'])
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('adds a box from the Add sheet, selects it and closes the sheet', () => {
    render(<PhoneEditor />)
    open('Add')
    const sheet = screen.getByRole('dialog', { name: 'Add to page' })
    fireEvent.click(within(within(sheet).getByRole('group', { name: 'Add to page' })).getByRole('button', { name: 'Headline' }))
    const s = useEditorStore.getState()
    expect(s.doc!.pages[0].blocks[0].kind).toBe('headline')
    expect(s.selectedBlockId).toBe(s.doc!.pages[0].blocks[0].id)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('button', { name: 'Undo' })).toBeEnabled()
  })

  it('opens the inspector in the Edit sheet and closes it again', () => {
    render(<PhoneEditor />)
    open('Edit')
    const sheet = screen.getByRole('dialog', { name: 'Edit' })
    expect(within(sheet).getByRole('tablist', { name: 'Inspector sections' })).toBeInTheDocument()
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('switches pages from the Pages sheet', () => {
    render(<PhoneEditor />)
    open('Pages')
    const sheet = screen.getByRole('dialog', { name: 'Pages' })
    fireEvent.click(within(sheet).getByRole('button', { name: '+ Add page' }))
    const s = useEditorStore.getState()
    fireEvent.click(within(sheet).getByRole('button', { name: `Page ${s.doc!.pages.length}` }))
    expect(useEditorStore.getState().currentPageId).toBe(s.doc!.pages.at(-1)!.id)
  })

  it('keeps zoom, Photobook, Share and Export PDF under More', () => {
    render(<PhoneEditor />)
    open('More')
    const sheet = screen.getByRole('dialog', { name: 'More' })
    fireEvent.change(within(sheet).getByLabelText('Zoom'), { target: { value: '1' } })
    expect(useEditorStore.getState().zoom).toBe(1)
    for (const name of ['Photobook', 'Share', 'Export PDF']) expect(within(sheet).getByRole('button', { name })).toBeInTheDocument()
    expect(within(sheet).getByRole('link', { name: 'AI settings' })).toHaveAttribute('href', '/editor/settings')
  })

  it('pages back and forth with the previous and next buttons', () => {
    render(<PhoneEditor />)
    open('Pages')
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Pages' })).getByRole('button', { name: '+ Add page' }))
    const [first, second] = useEditorStore.getState().doc!.pages
    useEditorStore.getState().setCurrentPage(first.id)
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
    expect(useEditorStore.getState().currentPageId).toBe(second.id)
    fireEvent.click(screen.getByRole('button', { name: 'Previous page' }))
    expect(useEditorStore.getState().currentPageId).toBe(first.id)
  })
  it('keeps what you were doing in a sheet when you close and reopen it', () => {
    render(<PhoneEditor />)
    open('Edit')
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Edit' })).getByRole('tab', { name: 'Layers' }))
    open('Edit')
    expect(screen.queryByRole('dialog')).toBeNull()
    open('Edit')
    expect(within(screen.getByRole('dialog', { name: 'Edit' })).getByRole('tab', { name: 'Layers' })).toHaveAttribute('aria-selected', 'true')
  })
  it('moves focus into a sheet when its tool opens it, and back to the tool when it closes', () => {
    render(<PhoneEditor />)
    open('More')
    const sheet = screen.getByRole('dialog', { name: 'More' })
    expect(sheet).toContainElement(document.activeElement as HTMLElement)
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }))
    expect(document.activeElement).toBe(within(bar()).getByRole('button', { name: 'More' }))
  })
})
