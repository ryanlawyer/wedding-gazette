'use client'

import { useState } from 'react'
import { autoFillCurrentPage } from './autoFill'

export function AutoFillButton() {
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const run = async () => {
    setBusy(true); setNote(null); setError(null)
    try { setNote(await autoFillCurrentPage()) } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  return (
    <div className="flex flex-col gap-1">
      <button type="button" disabled={busy} className="btn btn-ink" onClick={run}>
        {busy ? 'Filling…' : 'Auto-fill this page'}
      </button>
      {note && <p className="text-xs text-muted" aria-live="polite">{note}</p>}
      {error && <p role="alert" className="text-xs text-bad">{error}</p>}
    </div>
  )
}
