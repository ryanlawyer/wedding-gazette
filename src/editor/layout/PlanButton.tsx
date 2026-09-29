'use client'

import { useState } from 'react'
import { SECTION_GUIDES } from '@/ai/sections'
import { getTemplate } from '@/domain/templates'
import type { PlanPage } from '@/layout/planValidator'
import { useEditorStore } from '../store'
import { DialogShell } from '../ui/DialogShell'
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
      <button type="button" className="btn btn-ink" onClick={ask} disabled={busy !== null}>Plan the whole paper</button>
      {note && <span role="status" className="text-xs text-body">{note}</span>}
      {open && (
        <DialogShell title="Plan the whole paper">
            {busy === 'planning' && <p aria-live="polite">Planning your paper…</p>}
            {error && <p role="alert" className="text-bad">{error}</p>}
            {plan && (
              <>
                <ol className="flex flex-col gap-1.5" aria-label="Planned pages">
                  {plan.map((p, i) => (
                    <li key={i} className="rounded-md border border-rule bg-field px-3 py-2">
                      <strong>Page {i + 1}: {getTemplate(p.templateId)?.name ?? p.templateId}</strong>
                      <div className="text-xs text-muted">{p.sections.map((s) => SECTION_GUIDES[s].label).join(', ') || 'No stories'}</div>
                    </li>
                  ))}
                </ol>
                <p className="text-xs text-body">This replaces your current {pageCount} pages. Undo brings them back.</p>
                <p className="text-xs text-muted">Stories longer than their box are rewritten to fit. Undo does not restore that text.</p>
              </>
            )}
            <div className="flex gap-2">
              {plan && <button type="button" className="btn btn-primary" disabled={busy !== null} onClick={create}>{busy === 'creating' ? 'Creating…' : 'Create these pages'}</button>}
              {error && <button type="button" className="btn" onClick={ask}>Try again</button>}
              <button type="button" className="btn" disabled={busy === 'creating'} onClick={close}>Cancel</button>
            </div>
        </DialogShell>
      )}
    </>
  )
}
