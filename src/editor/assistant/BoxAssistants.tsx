'use client'

import { useState } from 'react'
import type { AdResult, ExtraResult } from '@/ai/schemas'
import type { Block } from '@/domain/types'
import { useContentStore } from '../contentStore'
import { Section } from '../inspector/fields'
import { useEditorStore } from '../store'
import { callAi } from './aiClient'

function useAssist(block: Block, type: 'ad' | 'extra') {
  const brief = useEditorStore((s) => s.doc?.brief ?? {})
  const content = useContentStore((s) => s.content)
  const patch = useContentStore((s) => s.patch)
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const id = block.content.type === 'ref' && block.content.contentType === type ? block.content.contentId : null
  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setError(null)
    try { await fn() } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  return { brief, content, patch, notes, setNotes, busy, error, id, run }
}

function Shell({ label, notes, setNotes, busy, error, onClick }: {
  label: string; notes: string; setNotes: (v: string) => void; busy: boolean; error: string | null; onClick: () => void
}) {
  return (
    <Section title="Writing assistant">
      <textarea aria-label="Notes for the assistant" rows={2} placeholder="What should it be about?" value={notes}
        onChange={(e) => setNotes(e.target.value)} className="rounded border px-2 py-1 text-sm" />
      <button type="button" className="self-start rounded bg-black px-2 py-1 text-sm text-white disabled:opacity-50" disabled={busy} onClick={onClick}>
        {busy ? 'Writing…' : label}
      </button>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </Section>
  )
}

export function AdAssistant({ block }: { block: Block }) {
  const a = useAssist(block, 'ad')
  const ad = a.id ? a.content.ads[a.id] : undefined
  if (!ad) return null
  const write = () => a.run(async () => {
    const r = await callAi<AdResult>('ad', { adKind: ad.adKind, brief: a.brief, notes: a.notes })
    a.patch('ad', ad.id, r)
  })
  return <Shell label="Write this ad" notes={a.notes} setNotes={a.setNotes} busy={a.busy} error={a.error} onClick={write} />
}

export function ExtraAssistant({ block }: { block: Block }) {
  const a = useAssist(block, 'extra')
  const extra = a.id ? a.content.extras[a.id] : undefined
  if (!extra) return null
  const write = () => a.run(async () => {
    const r = await callAi<ExtraResult>('extra', { extraKind: extra.extraKind, brief: a.brief, notes: a.notes })
    a.patch('extra', extra.id, { data: { ...extra.data, title: r.title, items: r.items } })
  })
  return <Shell label="Fill this box" notes={a.notes} setNotes={a.setNotes} busy={a.busy} error={a.error} onClick={write} />
}
