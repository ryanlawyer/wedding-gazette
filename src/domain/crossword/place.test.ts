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
  it('places 30 words on a 21 grid quickly, including a 21-letter answer', () => {
    const long = 'HAPPILYEVERAFTERTODAY'
    const words = [long, 'NICOLE', 'RYAN', 'WEDDING', 'CAKE', 'DANCE', 'RINGS', 'TOAST', 'VOWS', 'BOUQUET', 'GARTER',
      'TUXEDO', 'VEIL', 'CHAPEL', 'HONEYMOON', 'RECEPTION', 'BRIDESMAID', 'GROOMSMEN', 'ALTAR', 'KISS', 'FAMILY',
      'FRIENDS', 'CHAMPAGNE', 'FLOWERS', 'MUSIC', 'PARTY', 'LOVE', 'FOREVER', 'PROMISE', 'CELEBRATE']
    const started = performance.now()
    const { grid, placements, unplaced } = place(words, { size: 21, seed: 1 })
    expect(performance.now() - started).toBeLessThan(500)
    expect(grid).toHaveLength(21)
    expect(grid.every((row) => row.length === 21)).toBe(true)
    expect(placements[0]).toMatchObject({ answer: long, dir: 'across', row: 10, col: 0 })
    expect(placements.length + unplaced.length).toBe(30)
    expect(placements.length).toBeGreaterThanOrEqual(20)
    expect(placements.some((p) => p.row + (p.dir === 'down' ? p.answer.length : 1) > 15 || p.col + (p.dir === 'across' ? p.answer.length : 1) > 15)).toBe(true)
  })
  it('lists answers longer than the grid as unplaced instead of dropping them', () => {
    const { placements, unplaced } = place(['NICOLE', 'HAPPILYEVERAFTER'], { size: 15, seed: 1 })
    expect(placements.map((p) => p.answer)).toEqual(['NICOLE'])
    expect(unplaced).toEqual(['HAPPILYEVERAFTER'])
  })
  it('normalizes answers to capital letters only', () => {
    expect(normalizeAnswer("Nicole's Dog!")).toBe('NICOLESDOG')
  })
})
