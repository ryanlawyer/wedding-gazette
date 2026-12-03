import type { Placement } from '../content'
import { MIN_ANSWER_LENGTH } from './sizes'

export type Grid = (string | null)[][]
type Dir = 'across' | 'down'
interface Spot { row: number; col: number; dir: Dir }

export const normalizeAnswer = (s: string): string => s.toUpperCase().replace(/[^A-Z]/g, '')

/** mulberry32: small seeded PRNG so a seed always gives the same puzzle. */
function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const cellOf = (s: Spot, i: number): [number, number] => (s.dir === 'across' ? [s.row, s.col + i] : [s.row + i, s.col])
const get = (g: Grid, r: number, c: number): string | null => (r < 0 || c < 0 || r >= g.length || c >= g.length ? null : g[r][c])

/** Returns the number of crossings, or -1 if the word cannot go here. */
function fit(g: Grid, word: string, s: Spot): number {
  const n = g.length
  const [er, ec] = cellOf(s, word.length - 1)
  if (s.row < 0 || s.col < 0 || er >= n || ec >= n) return -1
  const [br, bc] = cellOf(s, -1)
  const [ar, ac] = cellOf(s, word.length)
  if (get(g, br, bc) || get(g, ar, ac)) return -1
  let crossings = 0
  for (let i = 0; i < word.length; i++) {
    const [r, c] = cellOf(s, i)
    const cur = g[r][c]
    if (cur === word[i]) { crossings++; continue }
    if (cur) return -1
    const side = s.dir === 'across' ? [get(g, r - 1, c), get(g, r + 1, c)] : [get(g, r, c - 1), get(g, r, c + 1)]
    if (side[0] || side[1]) return -1
  }
  return crossings
}

function write(g: Grid, word: string, s: Spot): Grid {
  const next = g.map((row) => [...row])
  for (let i = 0; i < word.length; i++) {
    const [r, c] = cellOf(s, i)
    next[r][c] = word[i]
  }
  return next
}

function bestSpot(g: Grid, word: string): Spot | null {
  const n = g.length
  const mid = (n - 1) / 2
  let best: { spot: Spot; score: number } | null = null
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      for (const dir of ['across', 'down'] as Dir[]) {
        const spot = { row: r, col: c, dir }
        const crossings = fit(g, word, spot)
        if (crossings < 1) continue
        const score = crossings * 100 - Math.abs(r - mid) - Math.abs(c - mid)
        if (!best || score > best.score) best = { spot, score }
      }
    }
  }
  return best?.spot ?? null
}

function number(placed: (Spot & { answer: string })[]): Placement[] {
  const starts = [...new Set(placed.map((p) => `${p.row},${p.col}`))]
    .map((k) => k.split(',').map(Number) as [number, number])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const numOf = new Map(starts.map(([r, c], i) => [`${r},${c}`, i + 1]))
  return placed.map((p) => ({ answer: p.answer, row: p.row, col: p.col, dir: p.dir, number: numOf.get(`${p.row},${p.col}`)! }))
}

/**
 * Freeform crossword: the first word goes across the middle, the rest (shuffled
 * by `seed`) are placed where they cross the most letters. Words that cannot
 * cross anything, or are longer than the grid, are returned in `unplaced`.
 */
export function place(words: string[], { size, seed }: { size: number; seed: number }) {
  const all = [...new Set(words.map(normalizeAnswer).filter((w) => w.length >= MIN_ANSWER_LENGTH))]
  const [first, ...rest] = all.filter((w) => w.length <= size)
  let grid: Grid = Array.from({ length: size }, () => Array<string | null>(size).fill(null))
  const placed: (Spot & { answer: string })[] = []
  const unplaced: string[] = all.filter((w) => w.length > size)
  if (!first) return { grid, placements: [] as Placement[], unplaced }

  const start: Spot = { row: Math.floor(size / 2), col: Math.floor((size - first.length) / 2), dir: 'across' }
  grid = write(grid, first, start)
  placed.push({ ...start, answer: first })

  const random = rng(seed)
  const order = rest.map((w) => ({ w, k: random() })).sort((a, b) => b.w.length - a.w.length || a.k - b.k).map((x) => x.w)
  for (const word of order) {
    const spot = bestSpot(grid, word)
    if (!spot) { unplaced.push(word); continue }
    grid = write(grid, word, spot)
    placed.push({ ...spot, answer: word })
  }
  return { grid, placements: number(placed), unplaced }
}
