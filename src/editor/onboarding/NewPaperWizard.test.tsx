import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NewPaperWizard } from './NewPaperWizard'

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
afterEach(() => { vi.unstubAllGlobals(); push.mockReset() })

const reply = (data: unknown, status = 200) => new Response(JSON.stringify({ success: true, data }), { status })

describe('NewPaperWizard', () => {
  it('collects the couple facts, look, and masthead, then creates the paper with a front page', async () => {
    const fetchFn = vi.fn(async (url: string, _init?: RequestInit) =>
      String(url).includes('/api/ai/mastheads') ? reply({ names: ['The Daily Vow', 'The Wedding Tribune', 'The Aisle Times'] }) : reply({ id: 'new1' }, 201))
    vi.stubGlobal('fetch', fetchFn)
    render(<NewPaperWizard />)
    fireEvent.change(screen.getByLabelText('The couple'), { target: { value: 'Ryan and Nicole' } })
    fireEvent.change(screen.getByLabelText('Wedding date'), { target: { value: 'Saturday, June 6' } })
    fireEvent.click(screen.getByRole('radio', { name: /1950s/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Suggest names' }))
    fireEvent.click(await screen.findByRole('button', { name: 'The Wedding Tribune' }))
    fireEvent.click(screen.getByRole('button', { name: 'Create my paper' }))
    await waitFor(() => expect(push).toHaveBeenCalledWith('/editor/new1'))
    const create = fetchFn.mock.calls.find(([u]) => String(u) === '/api/publications')!
    expect(JSON.parse(String(create[1]!.body))).toMatchObject({
      mastheadText: 'The Wedding Tribune', preset: 'weekly-1950', frontPage: true,
      brief: { couple: 'Ryan and Nicole', weddingDate: 'Saturday, June 6' },
    })
  })

  it('shows a Settings banner and disables Suggest names when AI is not configured', () => {
    render(<NewPaperWizard aiConfigured={false} />)
    expect(screen.getByRole('button', { name: 'Suggest names' })).toBeDisabled()
    const link = screen.getByRole('link', { name: 'Open AI settings' })
    expect(link).toHaveAttribute('href', '/editor/settings')
  })

  it('keeps the wedding party and inside jokes behind one disclosure', () => {
    render(<NewPaperWizard />)
    expect(screen.queryByLabelText('Inside jokes and details')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Add the wedding party and inside jokes' }))
    expect(screen.getByLabelText('Wedding party and key people')).toBeInTheDocument()
    expect(screen.getByLabelText('Inside jokes and details')).toBeInTheDocument()
  })
})
