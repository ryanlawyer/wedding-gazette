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
  it('Save and test saves a new connection, then tests it and shows the result in its row', async () => {
    const calls: string[] = []
    const saved = { id: 'c2', label: 'Backup', provider: 'anthropic', capabilities: ['text'], model: 'm', keyLast4: '1234' }
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      calls.push(`${init?.method} ${url}`)
      const data = url.endsWith('/test') ? { ok: true } : url.endsWith('/connections') ? saved : { connections: [...initial.connections, saved], settings: initial.settings, hasEncryptionKey: true }
      return new Response(JSON.stringify({ success: true, data, error: null }))
    }))
    render(<SettingsClient initial={initial} />)
    fireEvent.click(screen.getByRole('button', { name: '+ Add connection' }))
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Backup' } })
    fireEvent.change(screen.getByLabelText(/^API key/), { target: { value: 'sk-test' } })
    fireEvent.change(screen.getByLabelText(/^Model/), { target: { value: 'm' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save and test' }))
    expect(await screen.findByText('Works')).toBeInTheDocument()
    expect(calls.indexOf('POST /api/settings/connections')).toBeLessThan(calls.indexOf('POST /api/settings/test'))
    expect(screen.getByText('Backup')).toBeInTheDocument()
  })
  it('Save and test does not test when the save fails, and shows the save error', async () => {
    const calls: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      calls.push(`${init?.method} ${url}`)
      return new Response(JSON.stringify({ success: false, data: null, error: 'That key was rejected.' }))
    }))
    render(<SettingsClient initial={initial} />)
    fireEvent.click(screen.getByRole('button', { name: '+ Add connection' }))
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Backup' } })
    fireEvent.change(screen.getByLabelText(/^API key/), { target: { value: 'sk-test' } })
    fireEvent.change(screen.getByLabelText(/^Model/), { target: { value: 'm' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save and test' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('That key was rejected.')
    expect(calls).toEqual(['POST /api/settings/connections'])
  })
  it('marks a desk with no connection as not assigned', () => {
    render(<SettingsClient initial={initial} />)
    expect(screen.getByLabelText('Writing connection')).toHaveValue('c1')
    expect(screen.getByLabelText('Illustrations connection')).toHaveValue('')
    expect(screen.getAllByText('Not assigned')).toHaveLength(2)
    expect(screen.getByText('On the job')).toBeInTheDocument()
  })
})
