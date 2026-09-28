'use client'

import { useState } from 'react'
import type { Finding } from '@/export/preflight'
import { useContentStore } from './contentStore'
import { save } from './useAutosave'
import { useEditorStore } from './store'

interface ExportResult { findings: Finding[]; pageCount: number; pdfUrl: string }

export function ExportShare() {
  const doc = useEditorStore((s) => s.doc)
  const [open, setOpen] = useState<'export' | 'share' | null>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ExportResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  if (!doc) return null
  const shareUrl = typeof window === 'undefined' ? '' : `${window.location.origin}/read/${doc.slug}`

  const exportPdf = async () => {
    setOpen('export'); setBusy(true); setError(null); setResult(null)
    try {
      const s = useEditorStore.getState()
      if (s.dirty && s.doc) await save(s.doc)
      await useContentStore.getState().flush()
      const res = await fetch(`/api/publications/${doc.id}/export`, { method: 'POST' })
      const json = (await res.json()) as { success: boolean; data: ExportResult | null; error: string | null }
      if (!json.success || !json.data) throw new Error(json.error ?? 'Export failed.')
      setResult(json.data)
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(shareUrl); setCopied(true) } catch { setCopied(false) }
  }

  return (
    <div className="relative flex gap-2">
      <button type="button" className="rounded border px-2" onClick={() => setOpen(open === 'share' ? null : 'share')}>Share</button>
      <button type="button" className="rounded bg-black px-2 text-white disabled:opacity-50" disabled={busy} onClick={exportPdf}>{busy ? 'Making PDF…' : 'Export PDF'}</button>
      {open && (
        <div role="dialog" aria-label={open === 'share' ? 'Share' : 'Export'} className="absolute right-0 top-8 z-50 w-96 rounded border bg-white p-3 text-sm shadow-lg">
          {open === 'share' && (
            <div className="flex flex-col gap-2">
              <p>Anyone with this link can read the paper online (no login):</p>
              <input readOnly value={shareUrl} className="rounded border px-2 py-1 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} aria-label="Share link" />
              <div className="flex gap-2">
                <button type="button" className="rounded border px-2 py-1" onClick={copy}>{copied ? 'Copied' : 'Copy link'}</button>
                <a className="rounded border px-2 py-1" href={shareUrl} target="_blank" rel="noreferrer">Open</a>
              </div>
            </div>
          )}
          {open === 'export' && (
            <div className="flex flex-col gap-2">
              {busy && <p aria-live="polite">Laying out every page for print. This takes up to a minute.</p>}
              {error && <p role="alert" className="text-red-700">{error}</p>}
              {result && (
                <>
                  <p>{result.pageCount} pages ready at print size with bleed.</p>
                  {result.findings.length === 0 && <p className="text-green-800">No problems found.</p>}
                  <ul className="flex flex-col gap-1">
                    {result.findings.map((f, i) => (
                      <li key={i} className={f.severity === 'error' ? 'text-red-700' : 'text-amber-800'}>{f.severity === 'error' ? 'Fix before printing: ' : 'Check: '}{f.message}</li>
                    ))}
                  </ul>
                  <a className="self-start rounded bg-black px-2 py-1 text-white" href={result.pdfUrl}>Download PDF</a>
                </>
              )}
            </div>
          )}
          <button type="button" className="mt-2 text-xs underline" onClick={() => setOpen(null)}>Close</button>
        </div>
      )}
    </div>
  )
}
