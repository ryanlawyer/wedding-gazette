'use client'

import { useId, useState, type KeyboardEvent, type ReactElement } from 'react'
import { findBlock, removeBlock, updateBlock } from '@/domain/doc'
import type { Block, BlockKind } from '@/domain/types'
import { LayersPanel } from '../LayersPanel'
import { useEditorStore } from '../store'
import { Section, UnitField } from './fields'
import { AdPanel, ExtraPanel, HeadlinePanel, MastheadPanel, RulePanel } from './OtherPanels'
import { CrosswordPanel } from './CrosswordPanel'
import { PhotoPanel } from './PhotoPanel'
import { PaperPanel } from './PaperPanel'
import { PageTransfer } from './PageTransfer'
import { StoryPanel } from './StoryPanel'
import { AdAssistant, ExtraAssistant } from '../assistant/BoxAssistants'
import { StoryAssistant } from '../assistant/StoryAssistant'

const PANELS: Partial<Record<BlockKind, (p: { block: Block }) => ReactElement | null>> = {
  story: StoryPanel,
  pullquote: ({ block }) => <StoryPanel block={block} pullquote />,
  headline: HeadlinePanel,
  masthead: MastheadPanel,
  rule: RulePanel,
  ad: AdPanel,
  extra: ExtraPanel,
  photo: PhotoPanel,
  crossword: CrosswordPanel,
}

/** Writing assistants and other per-kind tools shown under the main panel. */
export const EXTRA_PANELS: Partial<Record<BlockKind, (p: { block: Block }) => ReactElement | null>> = {
  story: StoryAssistant,
  ad: AdAssistant,
  extra: ExtraAssistant,
}

const BLURBS: Record<BlockKind, string> = {
  masthead: 'The nameplate across the top',
  headline: 'A big line of type',
  story: 'A story set in columns',
  photo: 'A picture, halftoned for print',
  ad: 'An advertisement',
  pullquote: 'A quote lifted from a story',
  rule: 'A line to divide the page',
  crossword: 'The crossword puzzle',
  extra: 'A small feature box',
}

const TABS = [
  { id: 'box', label: 'Box' },
  { id: 'paper', label: 'Paper' },
  { id: 'layers', label: 'Layers' },
] as const
type TabId = (typeof TABS)[number]['id']

function GeometryPanel({ block }: { block: Block }) {
  const apply = useEditorStore((s) => s.apply)
  const set = (patch: Partial<Block>) => apply((d) => updateBlock(d, block.id, patch))
  return (
    <>
      <Section title="Position on the page">
        <div className="grid grid-cols-2 gap-2.5">
          <UnitField label="X (in)" short="X" unit="in" value={block.xIn} onChange={(v) => set({ xIn: v })} />
          <UnitField label="Y (in)" short="Y" unit="in" value={block.yIn} onChange={(v) => set({ yIn: v })} />
          <UnitField label="Width (in)" short="W" unit="in" value={block.wIn} min={0.25} onChange={(v) => set({ wIn: v })} />
          <UnitField label="Height (in)" short="H" unit="in" value={block.hIn} min={0.25} onChange={(v) => set({ hIn: v })} />
        </div>
        <div className="w-1/2">
          <UnitField label="Rotate (°)" short="Rotate" unit="°" step={1} value={block.rotationDeg} onChange={(v) => set({ rotationDeg: v })} />
        </div>
      </Section>
      <div className="flex gap-2 border-t border-rule pt-4">
        <button type="button" className="btn min-h-9! flex-1" onClick={() => set({ locked: !block.locked })}>{block.locked ? 'Unlock' : 'Lock in place'}</button>
        <button type="button" className="btn min-h-9! flex-1 border-editor-red! bg-transparent! font-semibold! text-editor-red!"
          onClick={() => apply((d) => removeBlock(d, block.id))}>Remove box</button>
      </div>
    </>
  )
}

function BoxTab({ block }: { block: Block | undefined }) {
  if (!block) return <p className="text-sm text-muted">Select a block on the page to edit it.</p>
  const Panel = PANELS[block.kind]
  const Extra = EXTRA_PANELS[block.kind]
  return (
    <div className="flex flex-col gap-[18px]">
      <div className="flex flex-col gap-0.5">
        <span className="eyebrow text-editor-red">{block.kind}</span>
        <span className="font-title text-[22px] font-semibold leading-tight">{BLURBS[block.kind]}</span>
      </div>
      {Panel && <Panel block={block} />}
      {Extra && <Extra block={block} />}
      <PageTransfer block={block} />
      <GeometryPanel block={block} />
    </div>
  )
}

export function Inspector() {
  const doc = useEditorStore((s) => s.doc)
  const selectedBlockId = useEditorStore((s) => s.selectedBlockId)
  const block = doc && selectedBlockId ? findBlock(doc, selectedBlockId)?.block : undefined
  const uid = useId()
  const [tab, setTab] = useState<TabId>('box')
  // Picking a box on the page brings its settings forward.
  const [seen, setSeen] = useState(selectedBlockId)
  if (seen !== selectedBlockId) {
    setSeen(selectedBlockId)
    if (selectedBlockId) setTab('box')
  }
  const tabId = (id: TabId) => `${uid}-tab-${id}`
  const panelId = (id: TabId) => `${uid}-panel-${id}`

  const onKeyDown = (e: KeyboardEvent) => {
    const at = TABS.findIndex((t) => t.id === tab)
    const to = e.key === 'ArrowRight' ? (at + 1) % TABS.length : e.key === 'ArrowLeft' ? (at + TABS.length - 1) % TABS.length
      : e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : -1
    if (to < 0) return
    e.preventDefault()
    setTab(TABS[to].id)
    document.getElementById(tabId(TABS[to].id))?.focus()
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div role="tablist" aria-label="Inspector sections" onKeyDown={onKeyDown} className="flex shrink-0 border-b border-rule">
        {TABS.map((t) => (
          <button key={t.id} id={tabId(t.id)} type="button" role="tab" aria-selected={tab === t.id} aria-controls={panelId(t.id)}
            tabIndex={tab === t.id ? 0 : -1} onClick={() => setTab(t.id)}
            className={`h-11 flex-1 cursor-pointer border-b-2 text-[13px] ${tab === t.id ? 'border-editor-red font-bold text-ink' : 'border-transparent text-muted'}`}>
            {t.label}
          </button>
        ))}
      </div>
      <div id={panelId(tab)} role="tabpanel" aria-labelledby={tabId(tab)} className="overflow-y-auto px-[18px] pb-6 pt-[18px]">
        {tab === 'box' && <BoxTab block={block} />}
        {tab === 'paper' && <PaperPanel />}
        {tab === 'layers' && <LayersPanel />}
      </div>
    </div>
  )
}
