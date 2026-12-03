import type { Block } from '@/domain/types'

export interface BlockChange { blockId: string; notes: string[] }

const EPS = 1e-6
const differs = (a: unknown, b: unknown) => (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) > EPS : a !== b)
const inch = (v: number) => `${Number(v.toFixed(3))} in`

/** What changed on each block between two versions of a page, in plain words. Unchanged blocks are left out. */
export function describeChanges(before: Block[], after: Block[]): BlockChange[] {
  const old = new Map(before.map((b) => [b.id, b]))
  return after.flatMap((b) => {
    const was = old.get(b.id)
    if (!was) return []
    const notes: string[] = []
    if (differs(was.xIn, b.xIn) || differs(was.yIn, b.yIn)) notes.push(`Moved to ${inch(b.xIn)} across, ${inch(b.yIn)} down`)
    if (differs(was.wIn, b.wIn) || differs(was.hIn, b.hIn)) notes.push(`Resized from ${inch(was.wIn)} × ${inch(was.hIn)} to ${inch(b.wIn)} × ${inch(b.hIn)}`)
    if (differs(was.style.columns, b.style.columns)) notes.push(`Columns: ${was.style.columns ?? 2} → ${b.style.columns ?? 2}`)
    if (differs(was.style.headSizePt, b.style.headSizePt)) notes.push(`Headline size: ${was.style.headSizePt ?? 36} → ${b.style.headSizePt} pt`)
    if (differs(was.style.sizePt, b.style.sizePt)) notes.push(`Headline size: ${was.style.sizePt ?? 48} → ${b.style.sizePt} pt`)
    return notes.length ? [{ blockId: b.id, notes }] : []
  })
}

/** True when the two block lists hold the same content and differ at most in the fields Tidy may change. */
export function onlyLayoutChanged(before: Block[], after: Block[]): boolean {
  if (before.length !== after.length) return false
  const LAYOUT_STYLE = new Set(['columns', 'headSizePt', 'sizePt'])
  return before.every((b, i) => {
    const a = after[i]
    if (a.id !== b.id || a.kind !== b.kind || a.rotationDeg !== b.rotationDeg || a.z !== b.z || a.locked !== b.locked) return false
    if (JSON.stringify(a.content) !== JSON.stringify(b.content)) return false
    const keys = new Set([...Object.keys(a.style), ...Object.keys(b.style)])
    return [...keys].every((k) => LAYOUT_STYLE.has(k) || a.style[k] === b.style[k])
  })
}
