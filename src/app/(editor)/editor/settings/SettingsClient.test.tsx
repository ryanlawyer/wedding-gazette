import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SettingsClient } from './SettingsClient'
import type { SettingsData } from './settingsApi'

vi.mock('next/link', () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }))
afterEach(() => vi.unstubAllGlobals())

const initial = {
  hasEncryptionKey: true,
  connections: [{ id: 'c1', label: 'Claude for writing', provider: 'anthropic', capabilities: ['text'], model: 'claude-opus-5', keyLast4: '7Qa2' }],
  settings: { writingConnectionId: 'c1', imageConnectionId: null, visionConnectionId: null },
} as unknown as SettingsData

describe('SettingsClient', () => {
  it('shows a connection\'s test result only after the editor presses Test', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ success: true, data: { ok: true }, error: null }))))
    render(<SettingsClient initial={initial} />)
    expect(screen.getByText('Not tested')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Test' }))
    expect(await screen.findByText('Works')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('Not tested')).toBeNull())
  })
  it('marks a desk with no connection as not assigned', () => {
    render(<SettingsClient initial={initial} />)
    expect(screen.getByLabelText('Writing connection')).toHaveValue('c1')
    expect(screen.getByLabelText('Illustrations connection')).toHaveValue('')
    expect(screen.getAllByText('Not assigned')).toHaveLength(2)
    expect(screen.getByText('On the job')).toBeInTheDocument()
  })
})
