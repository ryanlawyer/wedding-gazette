'use client'

import { addBlock, newBlock } from '@/domain/doc'
import { PRESET_LABELS } from '@/domain/themes'
import type { BlockKind } from '@/domain/types'
import { PlanButton } from './layout/PlanButton'
import { useEditorStore } from './store'

const ICONS: Record<BlockKind, string> = {
  story: 'M2 3h10M2 6h10M2 9h10M2 12h6',
  headline: 'M3 2v10M11 2v10M3 7h8',
  photo: 'M1.5 2.5h11v9h-11zM1.5 9l3-3 3 3 2-2 3 3',
  ad: 'M1.5 1.5h11v11h-11zM3.5 3.5h7v7h-7z',
  extra: 'M7 1.5l1.6 3.4 3.7.4-2.8 2.5.8 3.7L7 9.6l-3.3 1.9.8-3.7L1.7 5.3l3.7-.4z',
  crossword: 'M1.5 1.5h11v11h-11zM5.2 1.5v11M8.8 1.5v11M1.5 5.2h11M1.5 8.8h11',
  rule: 'M1 7h12',
  masthead: 'M1.5 3h11v4h-11zM3 10h8',
  pullquote: 'M3 4h3v3H3zM8 4h3v3H8zM3 7c0 2 1 3 3 3M8 7c0 2 1 3 3 3',
}

// The design's order first, then the kinds it doesn't show so every kind stays one click away.
const ADDABLE: { kind: BlockKind; label: string }[] = [
  { kind: 'story', label: 'Story' },
  { kind: 'headline', label: 'Headline' },
  { kind: 'photo', label: 'Photo' },
  { kind: 'ad', label: 'Ad' },
  { kind: 'extra', label: 'Extra' },
  { kind: 'crossword', label: 'Crossword' },
  { kind: 'rule', label: 'Rule' },
  { kind: 'masthead', label: 'Masthead' },
  { kind: 'pullquote', label: 'Pull quote' },
]

/** Second bar of the editor: one button per kind of box, plus the paper-wide planner and the page size. */
export function AddToPage({ onAdded, className = 'border-b border-rule px-5' }: { onAdded?: () => void; className?: string } = {}) {
  const doc = useEditorStore((s) => s.doc)
  const currentPageId = useEditorStore((s) => s.currentPageId)
  const apply = useEditorStore((s) => s.apply)
  const select = useEditorStore((s) => s.select)

  const add = (kind: BlockKind) => {
    if (!currentPageId) return
    const block = newBlock(kind)
    apply((d) => addBlock(d, currentPageId, block))
    select(block.id)
    onAdded?.()
  }

  return (
    <div className={`flex min-h-12 flex-wrap items-center gap-1.5 bg-panel py-1.5 ${className}`}>
      <span id="add-to-page" className="eyebrow mr-1.5">Add to page</span>
      <div role="group" aria-labelledby="add-to-page" className="flex flex-wrap items-center gap-1.5">
        {ADDABLE.map(({ kind, label }) => (
          <button key={kind} type="button" onClick={() => add(kind)} className="btn rounded-full! px-3!">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><path d={ICONS[kind]} /></svg>
            {label}
          </button>
        ))}
      </div>
      <div className="flex-1" />
      <PlanButton />
      {doc && (
        <span className="ml-2 text-xs text-muted">
          {PRESET_LABELS[doc.theme.preset].name} &middot; <span className="font-plex">{doc.pageWidthIn} × {doc.pageHeightIn} in</span> &middot; {doc.pages.length} pages
        </span>
      )}
    </div>
  )
}
