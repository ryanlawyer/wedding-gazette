'use client'

import { useState } from 'react'
import { SECTION_KINDS, type SectionKind } from '@/domain/content'
import type { Block } from '@/domain/types'
import { useContentStore } from '../contentStore'
import { CheckField, NumberField, Section, SelectField, TextField } from './fields'
import { StoryPicturePanel } from './StoryPicturePanel'
import { useBlockEditing } from './useBlockEditing'

export function StoryPanel({ block, pullquote = false }: { block: Block; pullquote?: boolean }) {
  const { setStyle, attach, createAndAttach, refId } = useBlockEditing(block)
  const articles = useContentStore((s) => s.content.articles)
  const patch = useContentStore((s) => s.patch)
  const [kind, setKind] = useState<SectionKind>('front-page-lead')
  const [error, setError] = useState<string | null>(null)
  const id = refId('article')
  const article = id ? articles[id] : undefined
  const options = [{ value: '', label: 'Choose a story…' }, ...Object.values(articles).map((a) => ({ value: a.id, label: a.headline || `Untitled ${a.sectionKind}` }))]

  const newStory = async () => {
    setError(null)
    try { await createAndAttach('article', { sectionKind: kind }) } catch (e) { setError((e as Error).message) }
  }

  return (
    <>
      <Section title={pullquote ? 'Pull quote from' : 'Story'}>
        <SelectField label="Use story" value={id ?? ''} options={options} onChange={(v) => v && attach('article', v)} />
        {!pullquote && (
          <div className="flex items-end gap-2">
            <div className="flex-1"><SelectField label="Section" value={kind} options={SECTION_KINDS} onChange={setKind} /></div>
            <button type="button" className="btn" onClick={newStory}>New story</button>
          </div>
        )}
        {error && <p role="alert" className="text-xs text-bad">{error}</p>}
      </Section>
      {article && !pullquote && (
        <Section title="Text">
          <TextField label="Headline" value={article.headline} onChange={(v) => patch('article', article.id, { headline: v })} />
          <TextField label="Deck" value={article.deck} onChange={(v) => patch('article', article.id, { deck: v })} />
          <TextField label="Byline" value={article.byline} onChange={(v) => patch('article', article.id, { byline: v })} />
          <TextField label="Body (blank line between paragraphs)" rows={10} value={article.body} onChange={(v) => patch('article', article.id, { body: v })} />
          <TextField label="Pull quote" value={article.pullQuote ?? ''} onChange={(v) => patch('article', article.id, { pullQuote: v || null })} />
        </Section>
      )}
      {!pullquote && (
        <Section title="Layout">
          <NumberField label="Columns" step={1} min={1} max={4} value={Number(block.style.columns ?? 2)} onChange={(v) => setStyle('columns', Math.min(4, Math.max(1, Math.round(v))))} />
          <NumberField label="Headline size (pt)" step={2} min={10} max={200} value={Number(block.style.headSizePt ?? 36)} onChange={(v) => setStyle('headSizePt', v)} />
          <CheckField label="Drop cap" checked={block.style.dropCap !== false} onChange={(v) => setStyle('dropCap', v)} />
          <TextField label="Kicker (banner above headline)" value={String(block.style.kicker ?? '')} onChange={(v) => setStyle('kicker', v)} />
          <TextField label="Jump line" value={String(block.style.jump ?? '')} onChange={(v) => setStyle('jump', v)} />
        </Section>
      )}
      {!pullquote && <StoryPicturePanel block={block} />}
    </>
  )
}
