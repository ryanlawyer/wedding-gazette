import { describe, expect, it } from 'vitest'
import { normalizeAnswer, place } from './place'

const WORDS = ['NICOLE', 'RYAN', 'WEDDING', 'CAKE', 'DANCE', 'RINGS', 'TOAST', 'VOWS']

const letterAt = (grid: (string | null)[][], r: number, c: number) => grid[r]?.[c] ?? null

describe('crossword placer', () => {
  it('places the first word first, across, near the middle', () => {
    const { placements } = place(WORDS, { size: 13, seed: 1 })
    expect(placements[0]).toMatchObject({ answer: 'NICOLE', dir: 'across', row: 6 })
  })
  it('is deterministic for a seed and differs across seeds', () => {
    expect(place(WORDS, { size: 13, seed: 7 })).toEqual(place(WORDS, { size: 13, seed: 7 }))
    const a = JSON.stringify(place(WORDS, { size: 13, seed: 1 }).placements)
    const b = JSON.stringify(place(WORDS, { size: 13, seed: 2 }).placements)
    expect(a === b).toBe(false)
  })
  it('writes every placed answer into the grid, crossing on shared letters', () => {
    const { grid, placements } = place(WORDS, { size: 13, seed: 3 })
    expect(placements.length).toBeGreaterThanOrEqual(6)
    for (const p of placements) {
      ;[...p.answer].forEach((ch, i) => {
        const [r, c] = p.dir === 'across' ? [p.row, p.col + i] : [p.row + i, p.col]
        expect(letterAt(grid, r, c)).toBe(ch)
      })
    }
  })
  it('reports words it could not fit and numbers clues in reading order', () => {
    const { unplaced, placements } = place(['ABC', 'XYZ'], { size: 11, seed: 1 })
    expect(unplaced).toEqual(['XYZ'])
    expect(placements[0].number).toBe(1)
  })
  it('normalizes answers to capital letters only', () => {
    expect(normalizeAnswer("Nicole's Dog!")).toBe('NICOLESDOG')
  })
})
