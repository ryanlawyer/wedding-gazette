'use client'

import Link from 'next/link'
import { useState } from 'react'
import {
  CAPABILITY_LABELS, PROVIDER_LABELS, PURPOSE_CAPABILITY, type Purpose,
} from '@/settings/providers'
import type { SettingsView } from '@/settings/settingsRepo'
import { ConnectionForm } from './ConnectionForm'
import { deleteConnection, getSettingsData, setPick, testConnection, type SettingsData } from './settingsApi'

const PURPOSES: { key: Purpose; label: string; field: keyof SettingsView }[] = [
  { key: 'writing', label: 'Writing', field: 'writingConnectionId' },
  { key: 'image', label: 'Images', field: 'imageConnectionId' },
  { key: 'vision', label: 'Vision', field: 'visionConnectionId' },
]

export function SettingsClient({ initial }: { initial: SettingsData }) {
  const [connections, setConnections] = useState(initial.connections)
  const [settings, setSettings] = useState(initial.settings)
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tests, setTests] = useState<Record<string, { ok: boolean; text: string }>>({})

  const refresh = async () => {
    const res = await getSettingsData()
    if (res.success && res.data) { setConnections(res.data.connections); setSettings(res.data.settings) }
    else setError(res.error ?? 'Could not load settings.')
  }

  const onSaved = async () => { setAdding(false); setEditingId(null); await refresh() }

  const remove = async (id: string) => {
    setError(null)
    const res = await deleteConnection(id)
    if (res.success) await refresh()
    else setError(res.error ?? 'Could not delete the connection.')
  }

  const pick = async (purpose: Purpose, connectionId: string | null) => {
    setError(null)
    const res = await setPick({ purpose, connectionId })
    if (res.success && res.data) setSettings(res.data)
    else setError(res.error ?? 'Could not set that.')
  }

  const runTest = async (id: string) => {
    setTests((t) => ({ ...t, [id]: { ok: false, text: 'Testing…' } }))
    const res = await testConnection(id)
    setTests((t) => ({ ...t, [id]: res.success ? { ok: true, text: 'Works ✓' } : { ok: false, text: res.error ?? 'Failed' } }))
  }

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 p-6">
      <div className="flex items-baseline gap-3">
        <Link href="/editor" className="text-sm text-neutral-500 hover:underline">Papers</Link>
        <h1 className="text-2xl font-semibold">AI settings</h1>
      </div>

      {!initial.hasEncryptionKey && (
        <p role="alert" className="rounded border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">
          Key storage is not configured on the server. Set <code>SETTINGS_ENCRYPTION_KEY</code> (32 random bytes, base64) to add connections and save keys.
        </p>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Connections</h2>
          {initial.hasEncryptionKey && !adding && !editingId && (
            <button type="button" className="rounded border px-3 py-1 text-sm" onClick={() => setAdding(true)}>Add connection</button>
          )}
        </div>

        {connections.length === 0 && !adding && (
          <p className="text-sm text-neutral-600" data-testid="connections-empty">No connections yet.</p>
        )}

        <ul className="flex flex-col gap-2">
          {connections.map((c) => (
            <li key={c.id} className="flex flex-col gap-2 rounded border p-3">
              {editingId === c.id ? (
                <ConnectionForm editing={c} hasEncryptionKey={initial.hasEncryptionKey} onSaved={onSaved} onCancel={() => setEditingId(null)} />
              ) : (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <strong>{c.label}</strong>
                  <span className="text-neutral-600">{PROVIDER_LABELS[c.provider]}</span>
                  <span className="text-neutral-600">{c.model}</span>
                  <span className="text-neutral-500">•••• {c.keyLast4}</span>
                  <span className="text-neutral-500">{c.capabilities.map((cap) => CAPABILITY_LABELS[cap]).join(', ')}</span>
                  <span className="ml-auto flex items-center gap-2">
                    {tests[c.id] && <span className={tests[c.id].ok ? 'text-green-700' : 'text-red-700'}>{tests[c.id].text}</span>}
                    <button type="button" className="rounded border px-2 py-0.5" onClick={() => runTest(c.id)}>Test</button>
                    <button type="button" className="rounded border px-2 py-0.5" onClick={() => setEditingId(c.id)}>Edit</button>
                    <button type="button" className="rounded border px-2 py-0.5" onClick={() => remove(c.id)}>Delete</button>
                  </span>
                </div>
              )}
            </li>
          ))}
        </ul>

        {adding && <ConnectionForm hasEncryptionKey={initial.hasEncryptionKey} onSaved={onSaved} onCancel={() => setAdding(false)} />}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">Which connection to use</h2>
        {PURPOSES.map(({ key, label, field }) => {
          const eligible = connections.filter((c) => c.capabilities.includes(PURPOSE_CAPABILITY[key]))
          return (
            <label key={key} className="flex items-center gap-2 text-sm">
              <span className="w-20">{label}</span>
              <select className="rounded border px-2 py-1" value={settings[field] ?? ''} onChange={(e) => pick(key, e.target.value || null)}>
                <option value="">None</option>
                {eligible.map((c) => <option key={c.id} value={c.id}>{c.label} — {c.model}</option>)}
              </select>
            </label>
          )
        })}
      </section>
    </main>
  )
}
