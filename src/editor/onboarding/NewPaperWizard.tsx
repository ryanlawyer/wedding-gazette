'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { DEFAULT_PRESET, ERA_PRESETS, PRESET_LABELS, type EraPreset } from '@/domain/themes'
import { TextField } from '../inspector/fields'
import { BRIEF_FIELDS } from '../inspector/PaperPanel'
import { callAi } from '../assistant/aiClient'
import { BackHeader } from '../ui/DeskHeader'

const LABELS: Record<string, string> = { couple: 'The couple', weddingDate: 'Wedding date', town: 'Town, State' }
const PLACEHOLDERS: Record<string, string> = { weddingDate: 'e.g. June 14, 2027', town: 'Printed in the folio line', howTheyMet: 'A few sentences is plenty' }
const BASIC_KEYS = ['couple', 'weddingDate', 'town', 'venue', 'howTheyMet', 'proposal']

function StepHeading({ n, title, note }: { n: number; title: string; note?: string }) {
  return (
    <div className="flex items-baseline gap-3 border-b-2 border-ink pb-2">
      <span className="font-title text-[15px] font-bold text-editor-red">{n}</span>
      <h2 className="font-title text-2xl font-semibold">{title}</h2>
      {note && <span className="text-[13px] text-muted">{note}</span>}
    </div>
  )
}

export function NewPaperWizard({ aiConfigured = true }: { aiConfigured?: boolean } = {}) {
  const router = useRouter()
  const [brief, setBrief] = useState<Record<string, string>>({})
  const [preset, setPreset] = useState<EraPreset>(DEFAULT_PRESET)
  const [masthead, setMasthead] = useState('')
  const [names, setNames] = useState<string[]>([])
  const [more, setMore] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const set = (key: string) => (v: string) => setBrief((b) => ({ ...b, [key]: v }))
  const fields = BRIEF_FIELDS.filter((f) => more || BASIC_KEYS.includes(f.key))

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
    <>
      <BackHeader />
      <main className="mx-auto flex max-w-[960px] flex-col gap-7 px-6 pb-12 pt-10">
        <div className="flex flex-col gap-1.5">
          <span className="eyebrow text-editor-red">New edition</span>
          <h1 className="font-title text-[44px] font-semibold leading-[1.05] tracking-tight">Start a new paper</h1>
        </div>

        {!aiConfigured && (
          <p role="alert" className="flex flex-wrap items-center gap-x-3.5 gap-y-1 rounded-md border border-ink bg-panel px-4 py-3 text-sm text-body">
            <span className="flex-1">The writing assistant is off. Connect one in AI settings to get name ideas and first drafts.</span>
            <Link href="/editor/settings" className="text-[13px] font-bold">Open AI settings</Link>
          </p>
        )}

        <section className="flex flex-col gap-4">
          <StepHeading n={1} title="About the couple" note="The writing assistant uses these facts in every story. Change them any time." />
          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            {fields.map((f) => (
              <TextField key={f.key} label={LABELS[f.key] ?? f.label.replace(/ \(folio line\)$/, '')} rows={f.rows ? Math.max(f.rows, 3) : undefined}
                placeholder={PLACEHOLDERS[f.key]} value={brief[f.key] ?? ''} onChange={set(f.key)} className="min-h-10 text-[15px]!" />
            ))}
          </div>
          {!more && (
            <button type="button" className="btn btn-quiet self-start text-body!" onClick={() => setMore(true)}>Add the wedding party and inside jokes</button>
          )}
        </section>

        <section className="flex flex-col gap-4">
          <StepHeading n={2} title="Pick a look" note="Every look prints in pure black and white." />
          <div role="radiogroup" aria-label="Look" className="grid gap-6 sm:grid-cols-3">
            {ERA_PRESETS.map((p) => (
              <button key={p} type="button" role="radio" aria-checked={preset === p} onClick={() => setPreset(p)}
                className={`flex cursor-pointer flex-col gap-3 rounded-lg bg-field p-3 text-left ${preset === p ? 'border-2 border-editor-red' : 'border border-rule'}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/eras/${p}.jpg`} alt="" className="h-[200px] w-full border border-rule object-cover object-top" />
                <span className="flex items-center justify-between text-[15px] font-bold text-ink">
                  {PRESET_LABELS[p].name}
                  {preset === p && <span className="text-[11px] font-bold tracking-widest text-editor-red">SELECTED</span>}
                </span>
                <span className="text-[13px] leading-snug text-muted">{PRESET_LABELS[p].pitch}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <StepHeading n={3} title="Name the paper" />
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <TextField label="Masthead" value={masthead} onChange={setMasthead} placeholder="The Daily Vow" className="min-h-11 font-title text-xl!" />
            </div>
            <button type="button" className="btn min-h-11! px-4!" disabled={!!busy || !aiConfigured} onClick={suggest}
              title={aiConfigured ? undefined : 'Turn on the writing assistant in AI settings'}>
              {busy === 'suggest' ? 'Thinking…' : 'Suggest names'}
            </button>
          </div>
          {names.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {names.map((n) => (
                <button key={n} type="button" className={`btn rounded-full! ${masthead === n ? 'bg-ink! text-panel!' : ''}`} onClick={() => setMasthead(n)}>{n}</button>
              ))}
            </div>
          )}
        </section>

        {error && <p role="alert" className="text-sm text-bad">{error}</p>}
        <div className="flex justify-end gap-3 border-t border-rule pt-5">
          <Link href="/editor" className="inline-flex h-[46px] items-center px-4 text-sm font-semibold text-body no-underline">Cancel</Link>
          <button type="button" className="btn btn-primary min-h-[46px]! px-6! text-[15px]!" disabled={!!busy} onClick={create}>
            {busy === 'create' ? 'Setting the type…' : 'Create my paper'}
          </button>
        </div>
      </main>
    </>
  )
}
