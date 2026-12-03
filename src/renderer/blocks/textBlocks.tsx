'use client'

import { Fragment, useLayoutEffect, useRef, useState } from 'react'
import { resolveRef, type Article } from '@/domain/content'
import { inlinePhotosOf, isSpanning, storyParagraphs, type InlinePhoto } from '@/domain/inlinePhoto'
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

/**
 * The floated pictures that go after paragraph `n` (0 is the start of the story). Past the last paragraph they
 * go at the end. Spanning pictures always sit at the top, under the byline, so they are not placed here.
 */
const picturesAt = (pictures: InlinePhoto[], n: number, last: number): InlinePhoto[] =>
  pictures.filter((p) => !isSpanning(p) && Math.min(p.after, last) === n)

/** The column height under the story's elements that span all columns, from the top of the box, in em. */
function roomUnder(el: HTMLElement, spanning: HTMLElement[], fontPx: number): string {
  const last = spanning[spanning.length - 1]
  const used = last ? last.offsetTop + last.offsetHeight + (parseFloat(getComputedStyle(last).marginBottom) || 0) : 0
  return `${(Math.max(0, el.clientHeight - used) / fontPx).toFixed(3)}em`
}

/**
 * Sets --gz-room on a story: the column height left under its headline, kicker, deck, byline and spanning
 * pictures (they span all columns at the top), so each floated picture can cap itself to fit a column. It sets
 * --gz-head-room first, the height under the text header alone, which caps the spanning pictures themselves. It uses layout offsets (the story is the
 * offsetParent of its children), which a rotated box does not change, and it is stored in em of the story's
 * font, which the page zoom scales with everything else, so a zoom or reader resize needs no new measurement.
 */
export function setPictureRoom(el: HTMLElement) {
  const fontPx = parseFloat(getComputedStyle(el).fontSize)
  if (!(fontPx > 0) || el.clientHeight <= 0) return
  const spanning = Array.from(el.children).filter((c) => getComputedStyle(c).columnSpan === 'all') as HTMLElement[]
  el.style.setProperty('--gz-head-room', roomUnder(el, spanning.filter((c) => !c.classList.contains('gz-inline-span')), fontPx))
  // The spanning pictures have now taken their capped size, so the room under them is final.
  el.style.setProperty('--gz-room', roomUnder(el, spanning, fontPx))
}

function useOverflow<T extends HTMLElement>(deps: unknown[], before?: (el: T) => void) {
  const ref = useRef<T>(null)
  const [over, setOver] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    let live = true
    const measure = () => {
      if (!live) return
      if (before) before(el)
      // Text that does not fit either runs past the bottom or spills into extra columns to the right.
      setOver(el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)
    }
    measure()
    // Web fonts can change the headline's height after the first layout, so measure again once they load.
    void document.fonts?.ready.then(measure)
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return { ref, over }
}

function StoryBody({ article, block }: { article: Article; block: Block }) {
  const columns = num(block.style.columns, 2)
  const dropCap = block.style.dropCap !== false
  const { content, doc } = useRender()
  const body = storyParagraphs(article.body)
  const pictures = inlinePhotosOf(block)
  // Each picture's photo size and caption set its height, and the paper's look sets the headline's fonts,
  // so a changed photo or theme re-measures the story too.
  const { ref, over } = useOverflow<HTMLDivElement>([article, block.wIn, block.hIn, block.style, content.photos, doc?.theme], setPictureRoom)
  return (
    <div ref={ref} className="gz-story" data-overflow={over ? 'true' : 'false'} style={{ columnCount: columns }}>
      {block.style.kicker && <div className="gz-kicker">{str(block.style.kicker)}</div>}
      {article.headline && <h2 className="gz-story-head" style={{ fontSize: `${num(block.style.headSizePt, 36) / 9.5}em` }}>{article.headline}</h2>}
      {article.deck && <p className="gz-deck">{article.deck}</p>}
      {article.byline && <p className="gz-byline">{article.byline}</p>}
      {pictures.filter(isSpanning).map((pic) => <InlineFigure key={`span-${pictures.indexOf(pic)}`} block={block} inline={pic} index={pictures.indexOf(pic)} />)}
      {picturesAt(pictures, 0, body.length).map((pic, k) => <InlineFigure key={`0-${k}`} block={block} inline={pic} index={pictures.indexOf(pic)} />)}
      {body.map((p, i) => (
        <Fragment key={i}>
          <p className={i === 0 && dropCap ? 'gz-p gz-dropcap' : 'gz-p'}>{p}</p>
          {picturesAt(pictures, i + 1, body.length).map((pic, k) => <InlineFigure key={`${i + 1}-${k}`} block={block} inline={pic} index={pictures.indexOf(pic)} />)}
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
