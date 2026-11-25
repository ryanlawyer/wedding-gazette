'use client'

import { getContent } from '@/domain/content'
import { inlinePhotoOf } from '@/domain/inlinePhoto'
import type { Block } from '@/domain/types'
import { useRender } from '../RenderContext'

/**
 * The picture inside a story box. It floats at the start of the article body, so the text wraps around it,
 * one column wide at most. Same treatment classes as a photo box, so print stays black and white.
 */
export function InlineFigure({ block }: { block: Block }) {
  const { content, photoSrc, mode } = useRender()
  const inline = inlinePhotoOf(block)
  const photo = inline ? getContent(content, 'photo', inline.photoId) : undefined
  if (!inline || !photo) return null
  const caption = inline.showCaption && (photo.caption || photo.credit)
  return (
    <figure className={`gz-inline-photo gz-inline-${inline.side}`} style={{ width: `${inline.widthPct}%` }} data-testid="inline-photo">
      <div className={`gz-photo-frame gz-treat-${photo.treatment}`}>
        <img src={photoSrc(photo, mode === 'print' ? 'print' : 'preview')} alt={photo.caption} draggable={false}
          // The photo's own size reserves its height before it loads, so the story's overflow check measures the final layout.
          width={photo.widthPx || undefined} height={photo.heightPx || undefined} />
      </div>
      {caption && (
        <figcaption>
          {photo.credit && <span className="gz-credit">{photo.credit}</span>}
          {photo.caption}
        </figcaption>
      )}
    </figure>
  )
}
