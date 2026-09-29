'use client'

import { useState } from 'react'
import type { TemplateBlock } from '@/domain/templates'
import { useEditorStore } from '../store'
import { applyLayoutToPage, requestLayouts, type Suggestions } from './layoutActions'

/** A scaled sketch of an arrangement: one labelled box per block. */
function Thumb({ blocks, widthIn, heightIn }: { blocks: TemplateBlock[]; widthIn: number; heightIn: number }) {
  return (
    <div className="relative w-32 border bg-white" style={{ aspectRatio: `${widthIn} / ${heightIn}` }}>
      {blocks.map((b, i) => (
        <div key={i} className="absolute overflow-hidden border border-neutral-500 bg-neutral-100 text-[8px] leading-none text-neutral-700"
          style={{ left: `${(b.xIn / widthIn) * 100}%`, top: `${(b.yIn / heightIn) * 100}%`, width: `${(b.wIn / widthIn) * 100}%`, height: `${(b.hIn / heightIn) * 100}%` }}>
          {b.kind}
        </div>
      ))}
    </div>
  )
}

/** Page rail entry point: asks for three new arrangements of this page and applies the one the editor picks. */
export function LayoutsButton() {
  const doc = useEditorStore((s) => s.doc)
  const [open, setOpen] = useState(false)
  const [layouts, setLayouts] = useState<Suggestions | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const ask = async () => {
    setOpen(true); setLayouts(null); setError(null); setBusy(true)
    try { setLayouts(await requestLayouts()) } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  const pick = (pageId: string, arrangement: TemplateBlock[]) => {
    if (!applyLayoutToPage(pageId, arrangement)) { setError('The page changed while you were looking. Try again.'); setLayouts(null); return }
    setOpen(false); setLayouts(null)
  }
  const close = () => { setOpen(false); setLayouts(null); setError(null) }

  return (
    <div className="flex flex-col gap-1">
      <button type="button" disabled={busy} className="rounded border px-2 py-1 text-xs disabled:opacity-50" onClick={ask}>New layouts</button>
      {open && doc && (
        <div role="dialog" aria-label="New layouts" className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="flex max-h-[80vh] w-[32rem] flex-col gap-3 overflow-y-auto rounded border bg-white p-4 text-sm">
            <h2 className="font-semibold">New layouts</h2>
            {busy && <p aria-live="polite">Arranging the page…</p>}
            {error && <p role="alert" className="text-red-700">{error}</p>}
            {layouts && (
              <>
                <ul className="flex flex-wrap gap-3" aria-label="Suggested layouts">
                  {layouts.layouts.map((blocks, i) => (
                    <li key={i} className="flex flex-col items-center gap-1">
                      <Thumb blocks={blocks} widthIn={doc.pageWidthIn} heightIn={doc.pageHeightIn} />
                      <button type="button" className="rounded border px-2 py-1 text-xs" onClick={() => pick(layouts.pageId, blocks)}>Use layout {i + 1}</button>
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-neutral-500">Replaces this page&rsquo;s blocks and keeps its content. Undo brings the old layout back.</p>
              </>
            )}
            <div className="flex gap-2">
              {error && <button type="button" className="rounded border px-3 py-1" onClick={ask}>Try again</button>}
              <button type="button" className="rounded border px-3 py-1" onClick={close}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
