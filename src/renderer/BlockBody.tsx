import type { Block } from '@/domain/types'

const textOf = (block: Block): string | null => (block.content.type === 'text' ? block.content.text : null)

/** Phase 1 placeholder bodies; Phase 2 replaces these with real block kinds. */
export function BlockBody({ block }: { block: Block }) {
  const text = textOf(block)
  switch (block.kind) {
    case 'masthead':
      return <div className="flex h-full items-center justify-center text-center text-[2.4em] font-bold uppercase tracking-wide">{text ?? 'Masthead'}</div>
    case 'headline':
      return <div className="text-[1.6em] font-bold leading-tight">{text ?? 'Headline'}</div>
    case 'story':
      return <div className="h-full overflow-hidden text-justify text-[0.75em] leading-snug [column-count:2] [column-gap:0.15in]">{text ?? 'Story body'}</div>
    case 'pullquote':
      return <div className="border-y-2 py-2 text-center text-[1.1em] italic">{text ?? 'Pull quote'}</div>
    case 'rule':
      return <div className="h-full border-t-2" />
    default:
      return <div className="flex h-full items-center justify-center border border-dashed text-[0.7em] uppercase opacity-60">{text ?? block.kind}</div>
  }
}
