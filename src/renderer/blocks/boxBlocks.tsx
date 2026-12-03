'use client'

import { resolveRef, type Ad, type Extra, type Photo } from '@/domain/content'
import type { Block } from '@/domain/types'
import { useRender } from '../RenderContext'
import { Placeholder } from './Placeholder'
import { WeatherExtra } from './WeatherExtra'

const paragraphs = (body: string): string[] => body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)

export function AdBlock({ block }: { block: Block }) {
  const { content, photoSrc, mode } = useRender()
  const ad = resolveRef(content, block) as Ad | undefined
  if (!ad) return <Placeholder>Ad — pick or write one in the side panel</Placeholder>
  const image = ad.imagePhotoId ? (content.photos[ad.imagePhotoId] as Photo | undefined) : undefined
  return (
    <div className={`gz-ad gz-ad-${ad.adKind}`}>
      {ad.headline && <div className="gz-ad-head">{ad.headline}</div>}
      {image && (
        <div className={`gz-ad-illustration gz-treat-${image.treatment}`}>
          <img src={photoSrc(image, mode === 'print' ? 'print' : 'preview')} alt={image.caption} draggable={false} />
        </div>
      )}
      {paragraphs(ad.body).map((p, i) => <p key={i}>{p}</p>)}
    </div>
  )
}

interface ExtraItem { label?: string; text?: string }

export function ExtraBlock({ block }: { block: Block }) {
  const { content } = useRender()
  const extra = resolveRef(content, block) as Extra | undefined
  if (!extra) return <Placeholder>Extra — weather, horoscope, schedule, menu, or index</Placeholder>
  if (extra.extraKind === 'weather') return <WeatherExtra extra={extra} boxWidthIn={block.wIn} />
  const title = typeof extra.data.title === 'string' ? extra.data.title : extra.extraKind
  const items = Array.isArray(extra.data.items) ? (extra.data.items as ExtraItem[]) : []
  return (
    <div className={`gz-extra gz-extra-${extra.extraKind}`}>
      <div className="gz-extra-title">{title}</div>
      <dl>
        {items.map((it, i) => (
          <div key={i} className="gz-extra-row"><dt>{it.label}</dt><dd>{it.text}</dd></div>
        ))}
      </dl>
    </div>
  )
}

export function PhotoBlock({ block }: { block: Block }) {
  const { content, photoSrc, mode } = useRender()
  const photo = resolveRef(content, block) as Photo | undefined
  const fit = block.style.fit === 'contain' ? 'contain' : 'cover'
  return (
    <figure className="gz-photo">
      <div className={`gz-photo-frame gz-treat-${photo?.treatment ?? 'halftone'}`}>
        {photo
          ? <img src={photoSrc(photo, mode === 'print' ? 'print' : 'preview')} alt={photo.caption} style={{ objectFit: fit }} draggable={false} />
          : <Placeholder className="gz-photo-empty">Photo</Placeholder>}
      </div>
      {(photo?.caption || photo?.credit) && (
        <figcaption>
          {photo.credit && <span className="gz-credit">{photo.credit}</span>}
          {photo.caption}
        </figcaption>
      )}
    </figure>
  )
}

