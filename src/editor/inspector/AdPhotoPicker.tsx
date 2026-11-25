'use client'

import type { Ad } from '@/domain/content'
import { editorPhotoSrc } from '@/renderer/photoSrc'
import { useContentStore } from '../contentStore'
import { Section } from './fields'

/** Pick a photo already in the Photobook as the ad's image (a logo, say), or remove the current image. */
export function AdPhotoPicker({ ad }: { ad: Ad }) {
  const publicationId = useContentStore((s) => s.publicationId)
  const photos = useContentStore((s) => s.content.photos)
  const patch = useContentStore((s) => s.patch)
  const list = Object.values(photos)
  const thumb = editorPhotoSrc(publicationId ?? '')

  return (
    <Section title="Use a Photobook photo">
      {list.length === 0 && <p className="text-xs text-muted">The Photobook is empty. Upload a photo there first.</p>}
      {list.length > 0 && (
        <ul className="grid grid-cols-3 gap-1.5">
          {list.map((p) => (
            <li key={p.id}>
              <button
                type="button" aria-pressed={ad.imagePhotoId === p.id}
                aria-label={`Use photo: ${p.caption || `${p.widthPx}×${p.heightPx}`}`}
                className={`block w-full rounded-sm border-2 p-0.5 ${ad.imagePhotoId === p.id ? 'border-ink' : 'border-rule'}`}
                onClick={() => patch('ad', ad.id, { imagePhotoId: p.id })}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={thumb(p, 'thumb')} alt="" className="h-14 w-full bg-panel object-contain" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {ad.imagePhotoId && (
        <button type="button" className="btn self-start" onClick={() => patch('ad', ad.id, { imagePhotoId: null })}>
          Remove image
        </button>
      )}
    </Section>
  )
}
