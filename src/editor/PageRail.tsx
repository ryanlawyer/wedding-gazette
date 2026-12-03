'use client'

import { useState } from 'react'
import { addPage, movePage, removePage, renamePage } from '@/domain/doc'
import { PAGE_NAME_MAX } from '@/domain/types'
import { getTemplate, TEMPLATES } from '@/domain/templates'
import { AutoFillButton } from './layout/AutoFillButton'
import { LayoutsButton } from './layout/LayoutsButton'
import { PolishButton } from './layout/PolishButton'
import { TidyButton } from './layout/TidyButton'
import { applyTemplateToCurrentPage } from './templateActions'
import { useEditorStore } from './store'
import { PageThumb } from './ui/PageThumb'

/** `compact`: shown full width in the phone layout's Pages sheet. */
export function PageRail({ compact = false }: { compact?: boolean } = {}) {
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
    <nav className={`flex flex-col gap-3.5 bg-panel text-sm ${compact ? 'w-full' : 'w-[212px] shrink-0 overflow-y-auto border-r border-rule p-4'}`} aria-label="Pages">
      <span className="eyebrow">Pages</span>
      <div className={`grid gap-3 ${compact ? 'grid-cols-4' : 'grid-cols-2'}`}>
        {doc.pages.map((p) => {
          const active = p.id === currentPageId
          return (
            <button key={p.id} type="button" onClick={() => { setConfirming(false); setCurrentPage(p.id) }}
              aria-current={active ? 'page' : undefined} aria-label={`Page ${p.index + 1}`}
              className="flex cursor-pointer flex-col gap-1.5 text-left text-ink">
              <PageThumb blocks={p.blocks} widthIn={doc.pageWidthIn} heightIn={doc.pageHeightIn}
                className={`w-full ${active ? 'border-2! border-editor-red outline-2 -outline-offset-4 outline-panel' : ''}`} />
              <span className={`truncate text-xs ${active ? 'font-bold' : ''}`}>{p.name ? `${p.index + 1} · ${p.name}` : `Page ${p.index + 1}`}</span>
            </button>
          )
        })}
      </div>
      <button type="button" className="btn btn-ink min-h-9! border-dashed! border-stone! bg-transparent!" onClick={() => apply((d) => addPage(d))}>+ Add page</button>
      {current && (
        <div className="flex gap-1.5">
          <button type="button" aria-label="Move page up" className="btn flex-1"
            onClick={() => apply((d) => movePage(d, current.id, current.index - 1))}>↑</button>
          <button type="button" aria-label="Move page down" className="btn flex-1"
            onClick={() => apply((d) => movePage(d, current.id, current.index + 1))}>↓</button>
          <button type="button" aria-label="Delete page" className="btn flex-1 text-bad!"
            disabled={doc.pages.length <= 1} onClick={() => setConfirming(true)}>✕</button>
        </div>
      )}
      {current && (
        <input key={`${current.id}:${current.name ?? ''}`} type="text" aria-label="Page name" className="input"
          placeholder="Name this page" maxLength={PAGE_NAME_MAX} defaultValue={current.name ?? ''}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
          onBlur={(e) => { e.currentTarget.value = e.currentTarget.value.trim(); apply((d) => renamePage(d, current.id, e.currentTarget.value)) }} />
      )}
      {current && confirming && (
        <div role="group" aria-label="Confirm delete" className="flex flex-col gap-2 rounded-md border border-bad bg-bad-bg p-2.5 text-xs text-ink">
          <span>Delete page {current.index + 1} and everything on it?</span>
          <div className="flex gap-1.5">
            <button type="button" className="btn btn-primary"
              onClick={() => { apply((d) => removePage(d, current.id)); setConfirming(false) }}>
              Delete page {current.index + 1}
            </button>
            <button type="button" className="btn" onClick={() => setConfirming(false)}>Cancel</button>
          </div>
        </div>
      )}
      <div className="h-px bg-rule" />
      <div className="flex flex-col gap-2">
        <label htmlFor="page-template" className="eyebrow">Layout for page {current ? current.index + 1 : ''}</label>
        <select id="page-template" value={templateId} onChange={(e) => setTemplateId(e.target.value)} className="input">
          {TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <button type="button" disabled={busy} className="btn btn-ink" onClick={applyLayout}>
          {busy ? 'Laying out…' : 'Apply layout'}
        </button>
        <p className="text-xs leading-snug text-muted">Replaces this page&rsquo;s boxes. Undo brings them back.</p>
        {templateError && <p role="alert" className="text-xs text-bad">{templateError}</p>}
        <AutoFillButton />
        <PolishButton />
        <LayoutsButton />
        <TidyButton />
      </div>
      {notMultipleOf4 && (
        <p className="rounded-md border border-warn bg-field p-2.5 text-xs text-warn">Print needs a multiple of 4 pages ({doc.pages.length} now).</p>
      )}
    </nav>
  )
}
