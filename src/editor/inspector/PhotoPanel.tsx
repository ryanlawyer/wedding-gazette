'use client'

import type { Block } from '@/domain/types'
import { useContentStore } from '../contentStore'
import { Section, SelectField } from './fields'
import { PhotoImageTools } from './ImageTools'
import { DpiNote, PhotoTextFields, PhotoUpload } from './PhotoFields'
import { useBlockEditing } from './useBlockEditing'

export function PhotoPanel({ block }: { block: Block }) {
  const { attach, setStyle, refId } = useBlockEditing(block)
  const photos = useContentStore((s) => s.content.photos)
  const photo = refId('photo') ? photos[refId('photo')!] : undefined
  const options = [{ value: '', label: 'Choose a photo…' }, ...Object.values(photos).map((p) => ({ value: p.id, label: p.caption || `Photo ${p.widthPx}×${p.heightPx}` }))]

  return (
    <>
    <Section title="Photo">
      <PhotoUpload onUploaded={(id) => attach('photo', id)} />
      <SelectField label="Use photo" value={photo?.id ?? ''} options={options} onChange={(v) => v && attach('photo', v)} />
      <SelectField label="Fit" value={String(block.style.fit ?? 'cover') as 'cover'} options={['cover', 'contain'] as const} onChange={(v) => setStyle('fit', v)} />
      {photo && (
        <>
          <DpiNote photo={photo} widthIn={block.wIn} heightIn={block.hIn} />
          <PhotoTextFields photo={photo} />
        </>
      )}
    </Section>
    <PhotoImageTools block={block} />
    </>
  )
}
