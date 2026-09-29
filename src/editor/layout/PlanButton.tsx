'use client'

import { useState } from 'react'
import { SECTION_GUIDES } from '@/ai/sections'
import { getTemplate } from '@/domain/templates'
import type { PlanPage } from '@/layout/planValidator'
import { useEditorStore } from '../store'
import { createPlannedPages, requestPlan } from './planActions'

/** Toolbar entry point: asks for a plan, shows it as a list, and replaces the paper's pages on confirm. */
export function PlanButton() {
  const pageCount = useEditorStore((s) => s.doc?.pages.length ?? 0)
  const [open, setOpen] = useState(false)
  const [plan, setPlan] = useState<PlanPage[] | null>(null)
  const [busy, setBusy] = useState<'planning' | 'creating' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState('')

  const ask = async () => {
    setOpen(true); setPlan(null); setError(null); setNote(''); setBusy('planning')
    try { setPlan(await requestPlan()) } catch (e) { setError((e as Error).message) } finally { setBusy(null) }
  }
  const create = async () => {
    if (!plan) return
    setBusy('creating'); setError(null)
    try { setNote(await createPlannedPages(plan)); setOpen(false); setPlan(null) } catch (e) { setError((e as Error).message) } finally { setBusy(null) }
  }
  const close = () => { setOpen(false); setPlan(null); setError(null) }

  return (
    <>
      <button type="button" className="rounded border px-2" onClick={ask} disabled={busy !== null}>Plan the whole paper</button>
      {note && <span role="status" className="text-xs text-neutral-600">{note}</span>}
      {open && (
        <div role="dialog" aria-label="Plan the whole paper" className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="flex max-h-[80vh] w-[32rem] flex-col gap-3 overflow-y-auto rounded border bg-white p-4 text-sm">
            <h2 className="font-semibold">Plan the whole paper</h2>
            {busy === 'planning' && <p aria-live="polite">Planning your paper…</p>}
            {error && <p role="alert" className="text-red-700">{error}</p>}
            {plan && (
              <>
                <ol className="flex flex-col gap-1" aria-label="Planned pages">
                  {plan.map((p, i) => (
                    <li key={i} className="rounded border px-2 py-1">
                      <strong>Page {i + 1}: {getTemplate(p.templateId)?.name ?? p.templateId}</strong>
                      <div className="text-xs text-neutral-600">{p.sections.map((s) => SECTION_GUIDES[s].label).join(', ') || 'No stories'}</div>
                    </li>
                  ))}
                </ol>
                <p className="text-xs text-neutral-700">This replaces your current {pageCount} pages. Undo brings them back.</p>
                <p className="text-xs text-neutral-500">Stories longer than their box are rewritten to fit. Undo does not restore that text.</p>
              </>
            )}
            <div className="flex gap-2">
              {plan && <button type="button" className="rounded bg-black px-3 py-1 text-white disabled:opacity-50" disabled={busy !== null} onClick={create}>{busy === 'creating' ? 'Creating…' : 'Create these pages'}</button>}
              {error && <button type="button" className="rounded border px-3 py-1" onClick={ask}>Try again</button>}
              <button type="button" className="rounded border px-3 py-1" disabled={busy === 'creating'} onClick={close}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
