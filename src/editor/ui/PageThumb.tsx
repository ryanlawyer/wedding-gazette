import type { Block, BlockKind } from '@/domain/types'

/** How each kind of box is drawn: a scaled sketch, not a render of the page. */
const LOOK: Record<BlockKind, string> = {
  masthead: 'bg-ink text-panel',
  headline: 'bg-ink text-panel',
  photo: 'bg-stone text-ink',
  story: 'border border-dashed bg-field text-ink',
  pullquote: 'border-y-2 bg-field text-ink',
  ad: 'border-2 bg-field text-ink',
  extra: 'border-2 bg-field text-ink',
  crossword: 'border bg-field text-ink',
  rule: 'bg-ink',
}

interface Props {
  blocks: Pick<Block, 'id' | 'kind' | 'xIn' | 'yIn' | 'wIn' | 'hIn'>[]
  widthIn: number
  heightIn: number
  className?: string
}

/** A page drawn as boxes at their true positions, each labelled by its kind. Decorative: the caption names the page. */
export function PageThumb({ blocks, widthIn, heightIn, className = '' }: Props) {
  return (
    <div aria-hidden className={`@container relative overflow-hidden border border-rule bg-field ${className}`} style={{ aspectRatio: `${widthIn} / ${heightIn}` }}>
      {blocks.map((b) => (
        <div key={b.id} className={`absolute overflow-hidden border-ink leading-none ${LOOK[b.kind]}`}
          style={{
            left: `${(b.xIn / widthIn) * 100}%`, top: `${(b.yIn / heightIn) * 100}%`,
            width: `${(b.wIn / widthIn) * 100}%`, height: `${(b.hIn / heightIn) * 100}%`,
            fontSize: 'max(5px, 4.5cqw)',
          }}>
          {b.kind !== 'rule' && <span className="px-[2%] py-[1%]">{b.kind}</span>}
        </div>
      ))}
    </div>
  )
}
