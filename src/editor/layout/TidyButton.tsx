'use client'

import { useState } from 'react'
import { DialogShell } from '../ui/DialogShell'
import { applyProposal, proposeRearrange, proposeTidy, type TidyProposal } from './tidyActions'

type Mode = 'tidy' | 'ai'
const TITLE: Record<Mode, string> = { tidy: 'Tidy layout', ai: 'Rearrange with AI' }

/**
 * Page rail entry point for two layout actions that never change content: Tidy layout (align, fit stories,
 * fill) and Rearrange with AI (a new arrangement, then Tidy). Both show the changes first; Apply is one Undo.
 */
export function TidyButton() {
  const [mode, setMode] = useState<Mode | null>(null)
  const [proposal, setProposal] = useState<TidyProposal | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = async (m: Mode) => {
    setMode(m); setProposal(null); setError(null); setBusy(true)
    try { setProposal(m === 'tidy' ? proposeTidy() : await proposeRearrange()) } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  const close = () => { setMode(null); setProposal(null); setError(null) }
  const apply = () => {
    if (!proposal) return
    if (!applyProposal(proposal)) { setProposal(null); setError('The page changed while you were looking. Try again.'); return }
    close()
  }

  return (
    <div className="flex flex-col gap-1">
      <button type="button" disabled={busy} className="btn btn-ink" onClick={() => run('tidy')}>Tidy layout</button>
      <button type="button" disabled={busy} className="btn btn-ink" onClick={() => run('ai')}>Rearrange with AI</button>
      {mode && (
        <DialogShell title={TITLE[mode]}>
          {busy && <p aria-live="polite">{mode === 'tidy' ? 'Tidying the page…' : 'Arranging the page…'}</p>}
          {error && <p role="alert" className="text-bad">{error}</p>}
          {proposal && <Review proposal={proposal} />}
          <div className="flex gap-2">
            {proposal && canApply(proposal) && (
              <button type="button" className="btn btn-primary" onClick={apply}>Apply</button>
            )}
            {error && <button type="button" className="btn" onClick={() => run(mode)}>Try again</button>}
            <button type="button" className="btn" onClick={close}>Cancel</button>
          </div>
        </DialogShell>
      )}
    </div>
  )
}

/** A proposal that would cut a story (hide some of its text) is shown but never applied. */
const canApply = (p: TidyProposal): boolean => p.changes.length > 0 && !p.blocked && p.problems.length === 0

function Review({ proposal }: { proposal: TidyProposal }) {
  const { changes, problems, blocked, dropped } = proposal
  return (
    <>
      {changes.length === 0 && <p>Nothing to change. The page is already tidy.</p>}
      <ul className="flex flex-col gap-1.5" aria-label="Layout changes">
        {changes.map((c) => (
          <li key={c.blockId} className="rounded-md border border-rule bg-field px-3 py-2">
            <span className="block">{c.name}</span>
            {c.notes.map((n) => <span key={n} className="block text-xs text-muted">{n}</span>)}
          </li>
        ))}
      </ul>
      {problems.length > 0 && (
        <div role="alert" className="text-xs text-warn">
          <p>These boxes do not fit, so this layout would cut them off. It can&rsquo;t be applied. Shorten them or make room on the page, then try again:</p>
          <ul className="list-disc pl-4">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
      )}
      {dropped > 0 && <p className="text-xs text-muted">{dropped} AI {dropped === 1 ? 'suggestion broke' : 'suggestions broke'} a layout rule and {dropped === 1 ? 'was' : 'were'} left out.</p>}
      {blocked && <p role="alert" className="text-bad">These changes would make boxes overlap or leave the safe area, so they can&rsquo;t be applied. Move the locked boxes or try again.</p>}
      {canApply(proposal) && <p className="text-xs text-muted">Only positions, sizes, story columns and headline sizes change. One Undo brings the old layout back.</p>}
    </>
  )
}
