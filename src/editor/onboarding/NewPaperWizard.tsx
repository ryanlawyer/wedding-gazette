'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { DEFAULT_PRESET, ERA_PRESETS, PRESET_LABELS, type EraPreset } from '@/domain/themes'
import { TextField } from '../inspector/fields'
import { BRIEF_FIELDS } from '../inspector/PaperPanel'
import { callAi } from '../assistant/aiClient'

const LABELS: Record<string, string> = { couple: 'The couple', weddingDate: 'Wedding date', town: 'Town, State' }

export function NewPaperWizard({ aiConfigured = true }: { aiConfigured?: boolean } = {}) {
  const router = useRouter()
  const [brief, setBrief] = useState<Record<string, string>>({})
  const [preset, setPreset] = useState<EraPreset>(DEFAULT_PRESET)
  const [masthead, setMasthead] = useState('')
  const [names, setNames] = useState<string[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const set = (key: string) => (v: string) => setBrief((b) => ({ ...b, [key]: v }))

  const suggest = async () => {
    setBusy('suggest'); setError(null)
    try { setNames((await callAi<{ names: string[] }>('mastheads', { brief, era: preset })).names) } catch (e) { setError((e as Error).message) } finally { setBusy(null) }
  }
  const create = async () => {
    setBusy('create'); setError(null)
    const title = brief.couple?.trim() ? `${brief.couple.trim()} wedding paper` : masthead.trim() || 'Wedding paper'
    try {
      const res = await fetch('/api/publications', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title, mastheadText: masthead.trim() || 'The Daily Vow', brief, preset, frontPage: true }),
      })
      const json = (await res.json()) as { success: boolean; data: { id: string } | null; error: string | null }
      if (!json.success || !json.data) throw new Error(json.error ?? 'Could not create the paper.')
      router.push(`/editor/${json.data.id}`)
    } catch (e) { setError((e as Error).message); setBusy(null) }
  }

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 p-6">
      <h1 className="text-2xl font-semibold">Start a new paper</h1>
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">1. About the couple</h2>
        <p className="text-sm text-neutral-600">The writing assistant uses these facts in every story. Fill in what you like; you can change it later.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {BRIEF_FIELDS.map((f) => (
            <TextField key={f.key} label={LABELS[f.key] ?? f.label.replace(/ \(folio line\)$/, '')} rows={f.rows} value={brief[f.key] ?? ''} onChange={set(f.key)} />
          ))}
        </div>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">2. Pick a look</h2>
        <div role="radiogroup" aria-label="Look" className="grid gap-3 sm:grid-cols-3">
          {ERA_PRESETS.map((p) => (
            <button key={p} type="button" role="radio" aria-checked={preset === p} onClick={() => setPreset(p)}
              className={`flex flex-col gap-2 rounded border-2 p-2 text-left ${preset === p ? 'border-black' : 'border-transparent bg-white'}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/eras/${p}.jpg`} alt="" className="w-full border" />
              <span className="text-sm font-semibold">{PRESET_LABELS[p].name}</span>
              <span className="text-xs text-neutral-600">{PRESET_LABELS[p].pitch}</span>
            </button>
          ))}
        </div>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">3. Name the paper</h2>
        {!aiConfigured && (
          <p role="alert" className="rounded border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">
            The writing assistant is not set up yet. <Link href="/editor/settings" className="underline">Add an AI connection in Settings</Link> to suggest names and write stories.
          </p>
        )}
        <TextField label="Masthead" value={masthead} onChange={setMasthead} />
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="rounded border px-2 py-1 text-sm disabled:opacity-50" disabled={!!busy || !aiConfigured} onClick={suggest}>
            {busy === 'suggest' ? 'Thinking…' : 'Suggest names'}
          </button>
          {names.map((n) => (
            <button key={n} type="button" className={`rounded-full border px-3 py-1 text-sm ${masthead === n ? 'bg-black text-white' : 'bg-white'}`} onClick={() => setMasthead(n)}>{n}</button>
          ))}
        </div>
      </section>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button type="button" className="self-start rounded bg-black px-4 py-2 text-white disabled:opacity-50" disabled={!!busy} onClick={create}>
        {busy === 'create' ? 'Setting the type…' : 'Create my paper'}
      </button>
    </main>
  )
}
