'use client'

import { useState } from 'react'
import { describeFix, type PolishIssue } from '@/layout/vision/validate'
import { useEditorStore } from '../store'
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
    const pageId = useEditorStore.getState().currentPageId
    if (!result || !pageId) return
    setBusy('applying'); setError(null)
    try {
      setNote(await applySelectedPolish(pageId, result.issues.filter((_, i) => chosen.has(i))))
      setOpen(false); setResult(null)
    } catch (e) { setError((e as Error).message) } finally { setBusy(null) }
  }
  const toggle = (i: number) => setChosen((c) => { const n = new Set(c); if (n.has(i)) n.delete(i); else n.add(i); return n })
  const close = () => { setOpen(false); setResult(null); setError(null) }

  return (
    <div className="flex flex-col gap-1">
      <button type="button" disabled={busy !== null} className="rounded border px-2 py-1 text-xs disabled:opacity-50" onClick={ask}>Polish this page</button>
      {note && <p role="status" className="text-[11px] text-neutral-600">{note}</p>}
      {open && (
        <div role="dialog" aria-label="Polish this page" className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="flex max-h-[80vh] w-[32rem] flex-col gap-3 overflow-y-auto rounded border bg-white p-4 text-sm">
            <h2 className="font-semibold">Polish this page</h2>
            {busy === 'looking' && <p aria-live="polite">Looking at the page…</p>}
            {error && <p role="alert" className="text-red-700">{error}</p>}
            {result && (
              <>
                {result.issues.length === 0 && <p>Nothing to fix here. The page looks good.</p>}
                <ul className="flex flex-col gap-1" aria-label="Suggested fixes">
                  {result.issues.map((issue, i) => <IssueRow key={i} issue={issue} checked={chosen.has(i)} onToggle={() => toggle(i)} />)}
                </ul>
                {result.dropped > 0 && <p className="text-xs text-neutral-500">{result.dropped} {result.dropped === 1 ? 'suggestion' : 'suggestions'} didn&rsquo;t fit the page and {result.dropped === 1 ? 'was' : 'were'} left out.</p>}
                {result.issues.length > 0 && <p className="text-xs text-neutral-500">Layout fixes are one Undo. Shortened stories are rewritten text; Undo does not restore it.</p>}
              </>
            )}
            <div className="flex gap-2">
              {result && result.issues.length > 0 && (
                <button type="button" className="rounded bg-black px-3 py-1 text-white disabled:opacity-50" disabled={busy !== null || chosen.size === 0} onClick={apply}>
                  {busy === 'applying' ? 'Applying…' : 'Apply selected'}
                </button>
              )}
              {error && <button type="button" className="rounded border px-3 py-1" onClick={ask}>Try again</button>}
              <button type="button" className="rounded border px-3 py-1" disabled={busy === 'applying'} onClick={close}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function IssueRow({ issue, checked, onToggle }: { issue: PolishIssue; checked: boolean; onToggle: () => void }) {
  return (
    <li className="rounded border px-2 py-1">
      <label className="flex items-start gap-2">
        <input type="checkbox" checked={checked} onChange={onToggle} className="mt-1" />
        <span>
          <span className="block">{issue.problem}</span>
          <span className="block text-xs text-neutral-600">{describeFix(issue.fix)}</span>
        </span>
      </label>
    </li>
  )
}
