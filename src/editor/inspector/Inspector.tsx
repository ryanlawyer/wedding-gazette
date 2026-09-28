'use client'

import type { ReactElement } from 'react'
import { findBlock, removeBlock, updateBlock } from '@/domain/doc'
import type { Block, BlockKind } from '@/domain/types'
import { useEditorStore } from '../store'
import { NumberField, Section } from './fields'
import { AdPanel, ExtraPanel, HeadlinePanel, MastheadPanel, RulePanel } from './OtherPanels'
import { CrosswordPanel } from './CrosswordPanel'
import { PhotoPanel } from './PhotoPanel'
import { PaperPanel } from './PaperPanel'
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

function GeometryPanel({ block }: { block: Block }) {
  const apply = useEditorStore((s) => s.apply)
  const set = (patch: Partial<Block>) => apply((d) => updateBlock(d, block.id, patch))
  return (
    <Section title="Position">
      <div className="grid grid-cols-2 gap-2">
        <NumberField label="X (in)" value={block.xIn} onChange={(v) => set({ xIn: v })} />
        <NumberField label="Y (in)" value={block.yIn} onChange={(v) => set({ yIn: v })} />
        <NumberField label="Width (in)" value={block.wIn} min={0.25} onChange={(v) => set({ wIn: v })} />
        <NumberField label="Height (in)" value={block.hIn} min={0.25} onChange={(v) => set({ hIn: v })} />
        <NumberField label="Rotate (°)" step={1} value={block.rotationDeg} onChange={(v) => set({ rotationDeg: v })} />
      </div>
      <button type="button" className="self-start rounded border border-red-300 px-2 py-1 text-sm text-red-700"
        onClick={() => apply((d) => removeBlock(d, block.id))}>Delete block</button>
    </Section>
  )
}

export function Inspector() {
  const doc = useEditorStore((s) => s.doc)
  const selectedBlockId = useEditorStore((s) => s.selectedBlockId)
  const block = doc && selectedBlockId ? findBlock(doc, selectedBlockId)?.block : undefined
  if (!block) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-neutral-500">Select a block on the page to edit it.</p>
        <PaperPanel />
      </div>
    )
  }
  const Panel = PANELS[block.kind]
  const Extra = EXTRA_PANELS[block.kind]
  return (
    <div className="flex flex-col gap-3" aria-label="Inspector">
      <h2 className="font-semibold capitalize">{block.kind}</h2>
      {Panel && <Panel block={block} />}
      {Extra && <Extra block={block} />}
      <GeometryPanel block={block} />
    </div>
  )
}
