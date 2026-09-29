'use client'

import { useState } from 'react'
import { addPage, movePage, removePage } from '@/domain/doc'
import { getTemplate, TEMPLATES } from '@/domain/templates'
import { AutoFillButton } from './layout/AutoFillButton'
import { LayoutsButton } from './layout/LayoutsButton'
import { PolishButton } from './layout/PolishButton'
import { applyTemplateToCurrentPage } from './templateActions'
import { useEditorStore } from './store'

export function PageRail() {
  const doc = useEditorStore((s) => s.doc)
  const currentPageId = useEditorStore((s) => s.currentPageId)
  const setCurrentPage = useEditorStore((s) => s.setCurrentPage)
  const apply = useEditorStore((s) => s.apply)
  const [confirming, setConfirming] = useState(false)
  const [templateId, setTemplateId] = useState(TEMPLATES[0].id)
  const [busy, setBusy] = useState(false)
  const [templateError, setTemplateError] = useState<string | null>(null)
  const applyLayout = async () => {
    const t = getTemplate(templateId)
    if (!t) return
    setBusy(true)
    setTemplateError(null)
    try { await applyTemplateToCurrentPage(t) } catch (e) { setTemplateError((e as Error).message) } finally { setBusy(false) }
  }
  if (!doc) return null
  const current = doc.pages.find((p) => p.id === currentPageId)
  const notMultipleOf4 = doc.pages.length % 4 !== 0

  return (
    <aside className="flex w-40 shrink-0 flex-col gap-2 border-r bg-white p-2 text-sm" aria-label="Pages">
      <div className="flex flex-col gap-1">
        {doc.pages.map((p) => (
          <button key={p.id} type="button" onClick={() => { setConfirming(false); setCurrentPage(p.id) }}
            aria-current={p.id === currentPageId ? 'page' : undefined}
            className={`rounded border px-2 py-1 text-left ${p.id === currentPageId ? 'bg-black text-white' : ''}`}>
            Page {p.index + 1}
          </button>
        ))}
      </div>
      <button type="button" className="rounded border px-2 py-1" onClick={() => apply((d) => addPage(d))}>Add page</button>
      {current && (
        <div className="flex gap-1">
          <button type="button" aria-label="Move page up" className="rounded border px-2"
            onClick={() => apply((d) => movePage(d, current.id, current.index - 1))}>↑</button>
          <button type="button" aria-label="Move page down" className="rounded border px-2"
            onClick={() => apply((d) => movePage(d, current.id, current.index + 1))}>↓</button>
          <button type="button" aria-label="Delete page" className="rounded border px-2 text-red-700"
            disabled={doc.pages.length <= 1} onClick={() => setConfirming(true)}>✕</button>
        </div>
      )}
      {current && confirming && (
        <div role="group" aria-label="Confirm delete" className="flex flex-col gap-1 rounded border border-red-300 bg-red-50 p-2 text-xs">
          <span>Delete page {current.index + 1} and everything on it?</span>
          <div className="flex gap-1">
            <button type="button" className="rounded bg-red-700 px-2 py-1 text-white"
              onClick={() => { apply((d) => removePage(d, current.id)); setConfirming(false) }}>
              Delete page {current.index + 1}
            </button>
            <button type="button" className="rounded border px-2 py-1" onClick={() => setConfirming(false)}>Cancel</button>
          </div>
        </div>
      )}
      <div className="flex flex-col gap-1 border-t pt-2">
        <label htmlFor="page-template" className="text-xs font-medium text-neutral-600">Page layout</label>
        <select id="page-template" value={templateId} onChange={(e) => setTemplateId(e.target.value)} className="rounded border px-1 text-xs">
          {TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <button type="button" disabled={busy} className="rounded border px-2 py-1 text-xs disabled:opacity-50" onClick={applyLayout}>
          {busy ? 'Laying out…' : 'Use layout on this page'}
        </button>
        <p className="text-[11px] text-neutral-500">Replaces this page&rsquo;s blocks. Undo brings them back.</p>
        {templateError && <p role="alert" className="text-xs text-red-700">{templateError}</p>}
        <AutoFillButton />
        <PolishButton />
        <LayoutsButton />
      </div>
      {notMultipleOf4 && (
        <p className="rounded bg-amber-100 p-2 text-xs text-amber-900">Print needs a multiple of 4 pages ({doc.pages.length} now).</p>
      )}
    </aside>
  )
}
