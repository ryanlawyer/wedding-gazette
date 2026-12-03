'use client'

import { getContent } from '@/domain/content'
import { INLINE_PHOTO_RATIOS, fittedWidthPct, inlinePhotoRatio, type InlinePhoto } from '@/domain/inlinePhoto'
import type { Block } from '@/domain/types'
import { useRender } from '../RenderContext'

/**
 * One picture inside a story box. It floats where it sits in the article body, so the text after it wraps
 * around it, one column wide at most, and never taller than the box: a picture that would be is scaled down.
 * With the photo's own shape the whole photo shows, uncropped. Same treatment classes as a photo box, so print
 * stays black and white.
 */
export function InlineFigure({ block, inline, index }: { block: Block; inline: InlinePhoto; index?: number }) {
  const { content, photoSrc, mode } = useRender()
  const photo = getContent(content, 'photo', inline.photoId)
  if (!photo) return null
  const ratio = inline.shape === 'own' ? undefined : INLINE_PHOTO_RATIOS[inline.shape]
  const caption = inline.showCaption && (photo.caption || photo.credit)
  // Never taller than the column height left under the story's headline (--gz-room, set by StoryBody), less
  // the figure's margins and about two caption lines. Width = height x shape, so CSS caps the width to match.
  const reserve = caption ? '2.8em' : '0.7em'
  const maxWidth = `calc((var(--gz-room, 1000in) - ${reserve}) * ${inlinePhotoRatio(inline, photo).toFixed(4)})`
  return (
    <figure className={`gz-inline-photo gz-inline-${inline.side}`} style={{ width: `${fittedWidthPct(block, inline, photo)}%`, maxWidth }} data-testid="inline-photo" data-inline-index={index}>
      <div className={`gz-photo-frame gz-treat-${photo.treatment}${ratio ? ' gz-inline-cropped' : ''}`} style={ratio ? { aspectRatio: ratio } : undefined}>
        <img src={photoSrc(photo, mode === 'print' ? 'print' : 'preview')} alt={photo.caption} draggable={false}
          // The photo's own size reserves its height before it loads, so the story's overflow check measures the final layout.
          // With a crop shape, the frame's aspect-ratio reserves the cropped height instead.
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
