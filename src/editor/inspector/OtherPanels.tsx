'use client'

import { useState } from 'react'
import { AD_KINDS, EXTRA_KINDS, PHOTO_TREATMENTS, type AdKind, type ExtraKind } from '@/domain/content'
import type { Block } from '@/domain/types'
import { useContentStore } from '../contentStore'
import { useEditorStore } from '../store'
import { CheckField, NumberField, Section, SelectField, TextField } from './fields'
import { useBlockEditing } from './useBlockEditing'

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
        <button type="button" className="rounded border px-2 py-1 text-sm" onClick={() => void createAndAttach('ad', { adKind: kind })}>New ad</button>
      </div>
      {ad && (
        <>
          <TextField label="Headline" value={ad.headline} onChange={(v) => patch('ad', ad.id, { headline: v })} />
          <TextField label="Copy" rows={6} value={ad.body} onChange={(v) => patch('ad', ad.id, { body: v })} />
        </>
      )}
    </Section>
  )
}

const itemsToText = (items: unknown): string =>
  Array.isArray(items) ? items.map((i: { label?: string; text?: string }) => `${i.label ?? ''}: ${i.text ?? ''}`).join('\n') : ''
const textToItems = (text: string) =>
  text.split('\n').filter((l) => l.trim()).map((l) => {
    const at = l.indexOf(':')
    return at < 0 ? { label: '', text: l.trim() } : { label: l.slice(0, at).trim(), text: l.slice(at + 1).trim() }
  })

export function ExtraPanel({ block }: { block: Block }) {
  const { createAndAttach, refId } = useBlockEditing(block)
  const extras = useContentStore((s) => s.content.extras)
  const patch = useContentStore((s) => s.patch)
  const [kind, setKind] = useState<ExtraKind>('weather')
  const extra = refId('extra') ? extras[refId('extra')!] : undefined
  return (
    <Section title="Extra">
      {!extra && (
        <div className="flex items-end gap-2">
          <div className="flex-1"><SelectField label="Kind" value={kind} options={EXTRA_KINDS} onChange={setKind} /></div>
          <button type="button" className="rounded border px-2 py-1 text-sm" onClick={() => void createAndAttach('extra', { extraKind: kind, data: { title: kind, items: [] } })}>New extra</button>
        </div>
      )}
      {extra && (
        <>
          <TextField label="Title" value={String(extra.data.title ?? '')} onChange={(v) => patch('extra', extra.id, { data: { ...extra.data, title: v } })} />
          <TextField label="Lines (Label: text)" rows={8} value={itemsToText(extra.data.items)} onChange={(v) => patch('extra', extra.id, { data: { ...extra.data, items: textToItems(v) } })} />
        </>
      )}
    </Section>
  )
}

export function PhotoPanel({ block }: { block: Block }) {
  const { attach, setStyle, refId } = useBlockEditing(block)
  const photos = useContentStore((s) => s.content.photos)
  const patch = useContentStore((s) => s.patch)
  const photo = refId('photo') ? photos[refId('photo')!] : undefined
  const options = [{ value: '', label: 'Choose a photo…' }, ...Object.values(photos).map((p) => ({ value: p.id, label: p.caption || p.originalKey.split('/').pop() || p.id }))]
  return (
    <Section title="Photo">
      <SelectField label="Use photo" value={photo?.id ?? ''} options={options} onChange={(v) => v && attach('photo', v)} />
      <SelectField label="Fit" value={String(block.style.fit ?? 'cover') as 'cover'} options={['cover', 'contain'] as const} onChange={(v) => setStyle('fit', v)} />
      {photo && (
        <>
          <SelectField label="Look" value={photo.treatment} options={PHOTO_TREATMENTS} onChange={(v) => patch('photo', photo.id, { treatment: v })} />
          <TextField label="Caption" rows={2} value={photo.caption} onChange={(v) => patch('photo', photo.id, { caption: v })} />
          <TextField label="Credit" value={photo.credit} onChange={(v) => patch('photo', photo.id, { credit: v })} />
        </>
      )}
    </Section>
  )
}
