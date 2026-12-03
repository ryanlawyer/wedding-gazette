'use client'

import { Fragment, useLayoutEffect, useRef, useState } from 'react'
import { resolveRef, type Article } from '@/domain/content'
import { inlinePhotosOf, storyParagraphs, type InlinePhoto } from '@/domain/inlinePhoto'
import type { Block } from '@/domain/types'
import { useRender } from '../RenderContext'
import { InlineFigure } from './InlineFigure'
import { Placeholder } from './Placeholder'

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback)
const num = (v: unknown, fallback: number): number => (typeof v === 'number' ? v : fallback)

export function MastheadBlock({ block }: { block: Block }) {
  const { doc } = useRender()
  const brief = doc?.brief ?? {}
  const folio = ['Vol. I, No. 1', brief.weddingDate || '[Wedding Date]', brief.town || '[Town, State]']
  return (
    <div className="gz-masthead">
      <div className="gz-ear">{str(block.style.leftEar, brief.weatherEar || 'Forecast: 100% chance of happy tears')}</div>
      <div className="gz-nameplate">{doc?.mastheadText || 'Your Masthead'}</div>
      <div className="gz-ear">{str(block.style.rightEar, 'Price: One Dance')}</div>
      <div className="gz-folio">{folio.map((f) => <span key={f}>{f}</span>)}</div>
    </div>
  )
}

export function HeadlineBlock({ block }: { block: Block }) {
  const text = block.content.type === 'text' ? block.content.text : 'Headline'
  const reversed = block.style.reversed === true
  return (
    <div className={`gz-headline${reversed ? ' gz-reversed' : ''}`} style={{ fontSize: `${num(block.style.sizePt, 48)}em`, textAlign: str(block.style.align, 'left') as 'left' }}>
      {text}
    </div>
  )
}

/** The pictures that go after paragraph `n` (0 is the start of the story). Past the last paragraph they go at the end. */
const picturesAt = (pictures: InlinePhoto[], n: number, last: number): InlinePhoto[] =>
  pictures.filter((p) => Math.min(p.after, last) === n)

function useOverflow<T extends HTMLElement>(deps: unknown[]) {
  const ref = useRef<T>(null)
  const [over, setOver] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    // Text that does not fit either runs past the bottom or spills into extra columns to the right.
    if (el) setOver(el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return { ref, over }
}

function StoryBody({ article, block }: { article: Article; block: Block }) {
  const columns = num(block.style.columns, 2)
  const dropCap = block.style.dropCap !== false
  const { content } = useRender()
  const body = storyParagraphs(article.body)
  const pictures = inlinePhotosOf(block)
  // Each picture's photo size and caption set its height, so a changed photo re-measures the story too.
  const { ref, over } = useOverflow<HTMLDivElement>([article, block.wIn, block.hIn, block.style, content.photos])
  return (
    <div ref={ref} className="gz-story" data-overflow={over ? 'true' : 'false'} style={{ columnCount: columns }}>
      {block.style.kicker && <div className="gz-kicker">{str(block.style.kicker)}</div>}
      {article.headline && <h2 className="gz-story-head" style={{ fontSize: `${num(block.style.headSizePt, 36) / 9.5}em` }}>{article.headline}</h2>}
      {article.deck && <p className="gz-deck">{article.deck}</p>}
      {article.byline && <p className="gz-byline">{article.byline}</p>}
      {picturesAt(pictures, 0, body.length).map((pic, k) => <InlineFigure key={`0-${k}`} block={block} inline={pic} />)}
      {body.map((p, i) => (
        <Fragment key={i}>
          <p className={i === 0 && dropCap ? 'gz-p gz-dropcap' : 'gz-p'}>{p}</p>
          {picturesAt(pictures, i + 1, body.length).map((pic, k) => <InlineFigure key={`${i + 1}-${k}`} block={block} inline={pic} />)}
        </Fragment>
      ))}
      {block.style.jump && <p className="gz-jump">{str(block.style.jump)}</p>}
    </div>
  )
}

export function StoryBlock({ block }: { block: Block }) {
  const { content } = useRender()
  const article = resolveRef(content, block) as Article | undefined
  if (!article) return <Placeholder>Story — Choose or write a story in the side panel</Placeholder>
  if (!article.headline && !article.body) {
    return <Placeholder>{article.sectionKind.replace(/-/g, ' ')} — write it in the side panel</Placeholder>
  }
  return <StoryBody article={article} block={block} />
}

export function PullquoteBlock({ block }: { block: Block }) {
  const { content } = useRender()
  const article = resolveRef(content, block) as Article | undefined
  const text = block.content.type === 'text' ? block.content.text : article?.pullQuote
  return <blockquote className="gz-pullquote">{text || 'Pull quote'}</blockquote>
}

export function RuleBlock({ block }: { block: Block }) {
  return <div className={block.style.orientation === 'vertical' ? 'gz-rule gz-rule-v' : 'gz-rule'} />
}
