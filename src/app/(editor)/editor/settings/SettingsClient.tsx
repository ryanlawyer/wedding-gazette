'use client'

import { useState } from 'react'
import {
  CAPABILITY_LABELS, PROVIDER_LABELS, PURPOSE_CAPABILITY, type Purpose,
} from '@/settings/providers'
import type { ConnectionView, SettingsView } from '@/settings/settingsRepo'
import { BackHeader } from '@/editor/ui/DeskHeader'
import { ConnectionForm } from './ConnectionForm'
import { deleteConnection, getSettingsData, setPick, testConnection, type SettingsData } from './settingsApi'

const PURPOSES: { key: Purpose; label: string; blurb: string; field: keyof SettingsView }[] = [
  { key: 'writing', label: 'Writing', blurb: 'Stories, ads, crossword clues, masthead ideas', field: 'writingConnectionId' },
  { key: 'image', label: 'Illustrations', blurb: 'Ad art, editorial cartoons, stylized photos', field: 'imageConnectionId' },
  { key: 'vision', label: 'Page review', blurb: 'Looks at a finished page and suggests fixes', field: 'visionConnectionId' },
]

type TestResult = { state: 'testing' | 'ok' | 'failed'; text: string }

const Check = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M2 6.5l2.5 2.5L10 3" /></svg>
)

function SectionHeading({ title, note, children }: { title: string; note?: string; children?: React.ReactNode }) {
  return (
    <div className="flex items-baseline gap-3 border-b-2 border-ink pb-2">
      <h2 className="font-title text-2xl font-semibold">{title}</h2>
      {note && <span className="text-[13px] text-muted">{note}</span>}
      <span className="flex-1" />
      {children}
    </div>
  )
}

/** "Last test" only ever shows what happened when the editor pressed Test in this session; nothing is stored. */
function TestBadge({ result }: { result?: TestResult }) {
  if (!result) return <span className="text-[13px] text-muted">Not tested</span>
  if (result.state === 'testing') return <span className="text-[13px] text-muted">Testing…</span>
  const tone = result.state === 'ok' ? 'bg-ok-bg text-ok-ink' : 'bg-bad-bg text-bad'
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${tone}`}>{result.text}</span>
}

export function SettingsClient({ initial }: { initial: SettingsData }) {
  const [connections, setConnections] = useState(initial.connections)
  const [settings, setSettings] = useState(initial.settings)
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tests, setTests] = useState<Record<string, TestResult>>({})

  const refresh = async () => {
    const res = await getSettingsData()
    if (res.success && res.data) { setConnections(res.data.connections); setSettings(res.data.settings) }
    else setError(res.error ?? 'Could not load settings.')
  }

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
    setTests((t) => ({ ...t, [id]: { state: 'testing', text: 'Testing…' } }))
    const res = await testConnection(id)
    setTests((t) => ({ ...t, [id]: res.success ? { state: 'ok', text: 'Works' } : { state: 'failed', text: res.error ?? 'Failed' } }))
  }

  const onSaved = async (saved: ConnectionView, andTest: boolean) => {
    setAdding(false); setEditingId(null)
    await Promise.all([refresh(), andTest ? runTest(saved.id) : undefined])
  }

  const th = 'border-b border-rule px-3 py-2 text-left'
  const td = 'border-b border-row-rule px-3 py-3.5'
  const mono = 'font-plex text-[13px]'

  return (
    <>
      <BackHeader />
      <main className="mx-auto flex max-w-[1000px] flex-col gap-8 px-6 pb-12 pt-10">
        <div className="flex flex-col gap-1.5">
          <span className="eyebrow text-editor-red">Wire services</span>
          <h1 className="font-title text-[44px] font-semibold leading-[1.05] tracking-tight">AI settings</h1>
          <p className="mt-1 max-w-[62ch] text-[15px] leading-relaxed text-body">
            Connect an AI service, then assign it to a desk. Keys are stored encrypted on the server and never shown again; you&rsquo;ll only see the last four characters.
          </p>
        </div>

        {!initial.hasEncryptionKey && (
          <p role="alert" className="rounded-md border border-warn bg-field p-3 text-sm text-warn">
            Key storage is not configured on the server. Set <code className="font-plex">SETTINGS_ENCRYPTION_KEY</code> (32 random bytes, base64) to add connections and save keys.
          </p>
        )}
        {error && <p role="alert" className="text-sm text-bad">{error}</p>}

        <section className="flex flex-col gap-3.5">
          <SectionHeading title="Desk assignments" note="Which connection handles each job" />
          <div className="grid gap-5 sm:grid-cols-3">
            {PURPOSES.map(({ key, label, blurb, field }) => {
              const eligible = connections.filter((c) => c.capabilities.includes(PURPOSE_CAPABILITY[key]))
              const assigned = Boolean(settings[field])
              return (
                <label key={key} className={`flex flex-col gap-2 rounded-lg border bg-panel p-4 ${assigned ? 'border-rule' : 'border-dashed border-stone'}`}>
                  <span className="font-title text-lg font-semibold">{label}</span>
                  <span className="text-xs leading-snug text-muted">{blurb}</span>
                  <select className="input" aria-label={`${label} connection`} value={settings[field] ?? ''} onChange={(e) => pick(key, e.target.value || null)}>
                    <option value="">None</option>
                    {eligible.map((c) => <option key={c.id} value={c.id}>{c.label} — {c.model}</option>)}
                  </select>
                  {assigned
                    ? <span className="flex items-center gap-1.5 text-xs font-semibold text-ok"><Check />On the job</span>
                    : <span className="text-xs font-semibold text-warn">Not assigned</span>}
                </label>
              )
            })}
          </div>
        </section>

        <section className="flex flex-col gap-3.5">
          <SectionHeading title="Connections">
            {initial.hasEncryptionKey && !adding && !editingId && (
              <button type="button" className="btn btn-ink font-bold!" onClick={() => setAdding(true)}>+ Add connection</button>
            )}
          </SectionHeading>

          {connections.length === 0 && !adding && (
            <p className="text-sm text-muted" data-testid="connections-empty">No connections yet.</p>
          )}

          {connections.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="eyebrow tracking-widest">
                    <th scope="col" className={th}>Name</th>
                    <th scope="col" className={th}>Service</th>
                    <th scope="col" className={th}>Used for</th>
                    <th scope="col" className={th}>Model</th>
                    <th scope="col" className={th}>Key</th>
                    <th scope="col" className={th}>Last test</th>
                    <th scope="col" className={th}><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {connections.map((c) => (
                    editingId === c.id ? (
                      <tr key={c.id}>
                        <td colSpan={7} className="py-3">
                          <ConnectionForm editing={c} hasEncryptionKey={initial.hasEncryptionKey} onSaved={onSaved} onCancel={() => setEditingId(null)} />
                        </td>
                      </tr>
                    ) : (
                      <tr key={c.id} className="bg-field">
                        <td className={`${td} font-semibold`}>{c.label}</td>
                        <td className={td}>{PROVIDER_LABELS[c.provider]}</td>
                        <td className={td}>{c.capabilities.map((cap) => CAPABILITY_LABELS[cap]).join(', ')}</td>
                        <td className={`${td} ${mono}`}>{c.model}</td>
                        <td className={`${td} ${mono} text-muted`}>•••• {c.keyLast4}</td>
                        <td className={td}><TestBadge result={tests[c.id]} /></td>
                        <td className={`${td} whitespace-nowrap text-right`}>
                          <button type="button" className="btn" onClick={() => runTest(c.id)}>Test</button>{' '}
                          <button type="button" className="btn btn-quiet" onClick={() => setEditingId(c.id)}>Edit</button>{' '}
                          <button type="button" className="btn btn-quiet" onClick={() => remove(c.id)}>Delete</button>
                        </td>
                      </tr>
                    )
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {adding && <ConnectionForm hasEncryptionKey={initial.hasEncryptionKey} onSaved={onSaved} onCancel={() => setAdding(false)} />}
      </main>
    </>
  )
}
