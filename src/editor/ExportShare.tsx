'use client'

import { useState } from 'react'
import { exportPublication, type ExportResult } from './exportActions'
import { usePublishState } from './publishState'
import { SharePanel } from './SharePanel'
import { useEditorStore } from './store'

export function ExportShare() {
  const doc = useEditorStore((s) => s.doc)
  const [open, setOpen] = useState<'export' | 'share' | null>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ExportResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const publish = usePublishState(doc?.id)
  if (!doc) return null
  const shareUrl = typeof window === 'undefined' ? '' : `${window.location.origin}/read/${doc.slug}`

  const exportPdf = async () => {
    setOpen('export'); setBusy(true); setError(null); setResult(null)
    try {
      setResult(await exportPublication(doc.id))
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  const toggleShare = () => {
    if (open !== 'share') void publish.reload()
    setOpen(open === 'share' ? null : 'share')
  }
  const label = publish.publishedAt === undefined ? null : publish.publishedAt ? 'Live' : 'Private'

  return (
    <div className="relative flex items-center gap-2.5">
      <button type="button" className="btn btn-ink" onClick={toggleShare}>
        Share{label && <span className="ml-1.5 rounded-sm border border-current px-1 text-[0.65rem] uppercase tracking-wide">{label}</span>}
      </button>
      <button type="button" className="btn btn-primary min-h-9! px-4! tracking-wide" disabled={busy} onClick={exportPdf}>{busy ? 'Making PDF…' : 'Export PDF'}</button>
      {open && (
        <div role="dialog" aria-label={open === 'share' ? 'Share' : 'Export'} className="absolute right-0 top-11 z-50 w-96 max-w-[calc(100vw-2rem)] rounded-lg border border-ink bg-panel p-4 text-sm text-body shadow-card">
          {open === 'share' && <SharePanel shareUrl={shareUrl} publish={publish} />}
          {open === 'export' && (
            <div className="flex flex-col gap-2">
              {busy && <p aria-live="polite">Laying out every page for print. This takes up to a minute.</p>}
              {error && <p role="alert" className="text-bad">{error}</p>}
              {result && (
                <>
                  <p>{result.pageCount} pages ready at print size with bleed.</p>
                  {result.findings.length === 0 && <p className="text-ok">No problems found.</p>}
                  <ul className="flex flex-col gap-1">
                    {result.findings.map((f, i) => (
                      <li key={i} className={f.severity === 'error' ? 'text-bad' : 'text-warn'}>{f.severity === 'error' ? 'Fix before printing: ' : 'Check: '}{f.message}</li>
                    ))}
                  </ul>
                  <a className="btn btn-primary self-start" href={result.pdfUrl}>Download PDF</a>
                </>
              )}
            </div>
          )}
          <button type="button" className="mt-3 text-xs text-body underline" onClick={() => setOpen(null)}>Close</button>
        </div>
      )}
    </div>
  )
}
