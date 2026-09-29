'use client'

import { useState } from 'react'
import { describeFix, type PolishIssue } from '@/layout/vision/validate'
import { DialogShell } from '../ui/DialogShell'
import { applySelectedPolish, requestPolish, type PolishResult } from './polishActions'

/** Page rail entry point: looks at the page, lists what it would fix with checkboxes, and applies the chosen fixes. */
export function PolishButton() {
  const [open, setOpen] = useState(false)
  const [result, setResult] = useState<PolishResult | null>(null)
  const [chosen, setChosen] = useState<Set<number>>(new Set())
  const [busy, setBusy] = useState<'looking' | 'applying' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState('')

  const ask = async () => {
    setOpen(true); setResult(null); setError(null); setNote(''); setBusy('looking')
    try {
      const r = await requestPolish()
      setResult(r)
      setChosen(new Set(r.issues.map((_, i) => i)))
    } catch (e) { setError((e as Error).message) } finally { setBusy(null) }
  }
  const apply = async () => {
    if (!result) return
    setBusy('applying'); setError(null)
    try {
      setNote(await applySelectedPolish(result.pageId, result.issues.filter((_, i) => chosen.has(i))))
      setOpen(false); setResult(null)
    } catch (e) { setError((e as Error).message) } finally { setBusy(null) }
  }
  const toggle = (i: number) => setChosen((c) => { const n = new Set(c); if (n.has(i)) n.delete(i); else n.add(i); return n })
  const close = () => { setOpen(false); setResult(null); setError(null) }

  return (
    <div className="flex flex-col gap-1">
      <button type="button" disabled={busy !== null} className="btn btn-ink" onClick={ask}>Polish this page</button>
      {note && <p role="status" className="text-xs text-muted">{note}</p>}
      {open && (
        <DialogShell title="Polish this page">
            {busy === 'looking' && <p aria-live="polite">Looking at the page…</p>}
            {error && <p role="alert" className="text-bad">{error}</p>}
            {result && (
              <>
                {result.issues.length === 0 && <p>Nothing to fix here. The page looks good.</p>}
                <ul className="flex flex-col gap-1.5" aria-label="Suggested fixes">
                  {result.issues.map((issue, i) => <IssueRow key={i} issue={issue} checked={chosen.has(i)} onToggle={() => toggle(i)} />)}
                </ul>
                {result.dropped > 0 && <p className="text-xs text-muted">{result.dropped} {result.dropped === 1 ? 'suggestion' : 'suggestions'} didn&rsquo;t fit the page and {result.dropped === 1 ? 'was' : 'were'} left out.</p>}
                {result.issues.length > 0 && <p className="text-xs text-muted">Layout fixes are one Undo. Shortened stories are rewritten text; Undo does not restore it.</p>}
              </>
            )}
            <div className="flex gap-2">
              {result && result.issues.length > 0 && (
                <button type="button" className="btn btn-primary" disabled={busy !== null || chosen.size === 0} onClick={apply}>
                  {busy === 'applying' ? 'Applying…' : 'Apply selected'}
                </button>
              )}
              {error && <button type="button" className="btn" onClick={ask}>Try again</button>}
              <button type="button" className="btn" disabled={busy === 'applying'} onClick={close}>Close</button>
            </div>
        </DialogShell>
      )}
    </div>
  )
}

function IssueRow({ issue, checked, onToggle }: { issue: PolishIssue; checked: boolean; onToggle: () => void }) {
  return (
    <li className="rounded-md border border-rule bg-field px-3 py-2">
      <label className="flex items-start gap-2">
        <input type="checkbox" checked={checked} onChange={onToggle} className="mt-1 size-4 accent-ink" />
        <span>
          <span className="block">{issue.problem}</span>
          <span className="block text-xs text-muted">{describeFix(issue.fix)}</span>
        </span>
      </label>
    </li>
  )
}
