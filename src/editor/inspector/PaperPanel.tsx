'use client'

import { applyPreset, ERA_PRESETS, PRESET_LABELS, type EraPreset } from '@/domain/themes'
import { useEditorStore } from '../store'
import { Section, SelectField, TextField } from './fields'

const BRIEF_FIELDS: { key: string; label: string }[] = [
  { key: 'weddingDate', label: 'Wedding date (folio line)' },
  { key: 'town', label: 'Town, State (folio line)' },
]

/** Shown when no block is selected: settings for the whole paper. */
export function PaperPanel() {
  const doc = useEditorStore((s) => s.doc)
  const apply = useEditorStore((s) => s.apply)
  if (!doc) return null
  const options = ERA_PRESETS.map((p) => ({ value: p, label: PRESET_LABELS[p].name }))
  return (
    <Section title="Paper">
      <SelectField label="Look" value={doc.theme.preset} options={options} onChange={(p: EraPreset) => apply((d) => applyPreset(d, p))} />
      <p className="text-xs text-neutral-500">{PRESET_LABELS[doc.theme.preset].pitch}</p>
      <TextField label="Paper name" value={doc.mastheadText} onChange={(v) => apply((d) => ({ ...d, mastheadText: v }))} />
      {BRIEF_FIELDS.map((f) => (
        <TextField key={f.key} label={f.label} value={doc.brief[f.key] ?? ''} onChange={(v) => apply((d) => ({ ...d, brief: { ...d.brief, [f.key]: v } }))} />
      ))}
    </Section>
  )
}
