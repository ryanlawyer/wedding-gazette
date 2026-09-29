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
      <button type="button" disabled={busy} className="rounded border px-2 py-1 text-xs disabled:opacity-50" onClick={run}>
        {busy ? 'Filling…' : 'Auto-fill this page'}
      </button>
      {note && <p className="text-[11px] text-neutral-600" aria-live="polite">{note}</p>}
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </div>
  )
}
