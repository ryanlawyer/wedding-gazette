'use client'

import { resolveRef, type Crossword } from '@/domain/content'
import type { Block } from '@/domain/types'
import { useRender } from '../RenderContext'
import { Placeholder } from './Placeholder'

function bounds(grid: (string | null)[][]) {
  let top = Infinity, left = Infinity, bottom = -1, right = -1
  grid.forEach((row, r) => row.forEach((cell, c) => {
    if (!cell) return
    top = Math.min(top, r); left = Math.min(left, c); bottom = Math.max(bottom, r); right = Math.max(right, c)
  }))
  return bottom < 0 ? null : { top, left, rows: bottom - top + 1, cols: right - left + 1 }
}

function Clues({ cw, dir }: { cw: Crossword; dir: 'across' | 'down' }) {
  const clueOf = (answer: string) => cw.words.find((w) => w.answer.toUpperCase().replace(/[^A-Z]/g, '') === answer)
  const list = cw.placements.filter((p) => p.dir === dir).sort((a, b) => a.number - b.number)
  return (
    <div className="gz-clues">
      <div className="gz-clues-head">{dir === 'across' ? 'Across' : 'Down'}</div>
      {list.map((p) => {
        const w = clueOf(p.answer)
        return <p key={`${dir}-${p.number}`}><b>{p.number}</b> {w?.clue || w?.hint || '…'} ({p.answer.length})</p>
      })}
    </div>
  )
}

export function CrosswordBlock({ block }: { block: Block }) {
  const { content } = useRender()
  const cw = resolveRef(content, block) as Crossword | undefined
  const box = cw ? bounds(cw.grid) : null
  if (!cw || !box) return <Placeholder>Crossword — add words in the side panel</Placeholder>
  const showAnswers = block.style.showAnswers === true
  const numbers = new Map(cw.placements.map((p) => [`${p.row},${p.col}`, p.number]))
  const cells = []
  for (let r = 0; r < box.rows; r++) {
    for (let c = 0; c < box.cols; c++) {
      const letter = cw.grid[box.top + r][box.left + c]
      const n = numbers.get(`${box.top + r},${box.left + c}`)
      cells.push(
        <g key={`${r}-${c}`}>
          <rect x={c} y={r} width={1} height={1} className={letter ? 'gz-cw-cell' : 'gz-cw-block'} />
          {letter && n && <text x={c + 0.06} y={r + 0.3} className="gz-cw-num">{n}</text>}
          {letter && showAnswers && <text x={c + 0.5} y={r + 0.78} className="gz-cw-letter">{letter}</text>}
        </g>,
      )
    }
  }
  return (
    <div className="gz-crossword">
      <svg viewBox={`-0.05 -0.05 ${box.cols + 0.1} ${box.rows + 0.1}`} className="gz-cw-grid" role="img" aria-label="Crossword grid">{cells}</svg>
      {!showAnswers && (
        <div className="gz-cw-clues">
          <Clues cw={cw} dir="across" />
          <Clues cw={cw} dir="down" />
        </div>
      )}
    </div>
  )
}
