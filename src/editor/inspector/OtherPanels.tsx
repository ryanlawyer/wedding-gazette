'use client'

import { useState } from 'react'
import { AD_KINDS, EXTRA_KINDS, type AdKind, type ExtraKind } from '@/domain/content'
import type { Block } from '@/domain/types'
import { DEFAULT_WEATHER_TITLE, keepDayFields } from '@/domain/weather'
import { useContentStore } from '../contentStore'
import { useEditorStore } from '../store'
import { CheckField, NumberField, Section, SelectField, TextField } from './fields'
import { AdPhotoPicker } from './AdPhotoPicker'
import { AdImageTools } from './ImageTools'
import { useBlockEditing } from './useBlockEditing'
import { WeatherDayControls } from './WeatherDayControls'

export function HeadlinePanel({ block }: { block: Block }) {
  const { setStyle, setText } = useBlockEditing(block)
  return (
    <Section title="Headline">
      <TextField label="Text" rows={2} value={block.content.type === 'text' ? block.content.text : ''} onChange={setText} />
      <NumberField label="Size (pt)" step={2} min={8} max={300} value={Number(block.style.sizePt ?? 48)} onChange={(v) => setStyle('sizePt', v)} />
      <SelectField label="Align" value={String(block.style.align ?? 'left') as 'left'} options={['left', 'center', 'right'] as const} onChange={(v) => setStyle('align', v)} />
      <CheckField label="White on black" checked={block.style.reversed === true} onChange={(v) => setStyle('reversed', v)} />
    </Section>
  )
}

export function MastheadPanel({ block }: { block: Block }) {
  const { setStyle } = useBlockEditing(block)
  const doc = useEditorStore((s) => s.doc)
  const apply = useEditorStore((s) => s.apply)
  if (!doc) return null
  return (
    <Section title="Masthead">
      <TextField label="Paper name" value={doc.mastheadText} onChange={(v) => apply((d) => ({ ...d, mastheadText: v }))} />
      <TextField label="Left ear" value={String(block.style.leftEar ?? '')} onChange={(v) => setStyle('leftEar', v)} />
      <TextField label="Right ear" value={String(block.style.rightEar ?? '')} onChange={(v) => setStyle('rightEar', v)} />
    </Section>
  )
}

export function RulePanel({ block }: { block: Block }) {
  const { setStyle } = useBlockEditing(block)
  return (
    <Section title="Rule">
      <SelectField label="Direction" value={String(block.style.orientation ?? 'horizontal') as 'horizontal'} options={['horizontal', 'vertical'] as const} onChange={(v) => setStyle('orientation', v)} />
    </Section>
  )
}

export function AdPanel({ block }: { block: Block }) {
  const { createAndAttach, attach, refId } = useBlockEditing(block)
  const ads = useContentStore((s) => s.content.ads)
  const patch = useContentStore((s) => s.patch)
  const [kind, setKind] = useState<AdKind>('display')
  const ad = refId('ad') ? ads[refId('ad')!] : undefined
  const options = [{ value: '', label: 'Choose an ad…' }, ...Object.values(ads).map((a) => ({ value: a.id, label: a.headline || `Untitled ${a.adKind} ad` }))]
  return (
    <Section title="Ad">
      <SelectField label="Use ad" value={ad?.id ?? ''} options={options} onChange={(v) => v && attach('ad', v)} />
      <div className="flex items-end gap-2">
        <div className="flex-1"><SelectField label="Kind" value={kind} options={AD_KINDS} onChange={setKind} /></div>
        <button type="button" className="btn" onClick={() => void createAndAttach('ad', { adKind: kind })}>New ad</button>
      </div>
      {ad && (
        <>
          <TextField label="Headline" value={ad.headline} onChange={(v) => patch('ad', ad.id, { headline: v })} />
          <TextField label="Copy" rows={6} value={ad.body} onChange={(v) => patch('ad', ad.id, { body: v })} />
          <AdPhotoPicker ad={ad} />
          <AdImageTools ad={ad} />
        </>
      )}
    </Section>
  )
}

export const itemsToText = (items: unknown): string =>
  Array.isArray(items)
    ? items.map((i: { label?: string; text?: string }) => (i.label ? `${i.label}: ${i.text ?? ''}` : (i.text ?? ''))).join('\n')
    : ''
/** A line is "Label: text", split at the first ": " so "3:30 p.m.: Ceremony" keeps its time. */
export const textToItems = (text: string) =>
  text.split('\n').filter((l) => l.trim()).map((l) => {
    const at = l.indexOf(': ')
    return at < 0 ? { label: '', text: l.trim() } : { label: l.slice(0, at).trim(), text: l.slice(at + 2).trim() }
  })

export function ExtraPanel({ block }: { block: Block }) {
  const { createAndAttach, refId } = useBlockEditing(block)
  const extras = useContentStore((s) => s.content.extras)
  const patch = useContentStore((s) => s.patch)
  const [kind, setKind] = useState<ExtraKind>('weather')
  const extra = refId('extra') ? extras[refId('extra')!] : undefined
  // Raw text lives here so blank lines and half-typed lines survive; reset only when another extra is selected.
  const [text, setText] = useState(itemsToText(extra?.data.items))
  const [textFor, setTextFor] = useState(extra?.id)
  if (extra?.id !== textFor) {
    setTextFor(extra?.id)
    setText(itemsToText(extra?.data.items))
  }
  return (
    <Section title="Extra">
      {!extra && (
        <div className="flex items-end gap-2">
          <div className="flex-1"><SelectField label="Kind" value={kind} options={EXTRA_KINDS} onChange={setKind} /></div>
          <button type="button" className="btn" onClick={() => void createAndAttach('extra', { extraKind: kind, data: { title: kind === 'weather' ? DEFAULT_WEATHER_TITLE : kind, items: [] } })}>New extra</button>
        </div>
      )}
      {extra && (
        <>
          <TextField label="Title" value={String(extra.data.title ?? '')} onChange={(v) => patch('extra', extra.id, { data: { ...extra.data, title: v } })} />
          <TextField label="Lines (Label: text)" rows={8} value={text} onChange={(v) => { setText(v); patch('extra', extra.id, { data: { ...extra.data, items: keepDayFields(textToItems(v), extra.data.items) } }) }} />
          {extra.extraKind === 'weather' && (
            <WeatherDayControls items={extra.data.items} onChange={(items) => patch('extra', extra.id, { data: { ...extra.data, items } })} />
          )}
        </>
      )}
    </Section>
  )
}
