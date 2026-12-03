'use client'

import type { ContentMap } from '@/domain/content'
import { fittedWidthPct, inlinePhotosOf } from '@/domain/inlinePhoto'
import type { Block } from '@/domain/types'
import { GRID_IN } from '@/domain/units'
import type { MeasureStory } from '@/layout/tidy/tidy'
import { setPictureRoom } from '@/renderer/blocks/textBlocks'

/** The same test as the overflow badge: text runs past the bottom or spills into extra columns. */
const overflows = (story: HTMLElement): boolean =>
  story.scrollHeight > story.clientHeight + 1 || story.scrollWidth > story.clientWidth + 1

/**
 * Inline pictures take their width from the story box's size, which React set for the old size. Set each one's
 * width for the candidate box, the way InlineFigure would. Returns a function that puts the old widths back.
 */
function sizePictures(story: HTMLElement, block: Block, content: ContentMap): () => void {
  const list = inlinePhotosOf(block)
  const figures = Array.from(story.querySelectorAll<HTMLElement>('[data-inline-index]'))
  const saved = figures.map((f) => f.style.width)
  for (const f of figures) {
    const inline = list[Number(f.dataset.inlineIndex)]
    const photo = inline && content.photos[inline.photoId]
    if (inline && photo) f.style.width = `${fittedWidthPct(block, inline, photo)}%`
  }
  return () => figures.forEach((f, i) => { f.style.width = saved[i] })
}

/**
 * Measure stories in the editor's canvas. For a story block on screen, it briefly sets the box to the given
 * width, column count and headline size, finds the smallest height on the 1/8 in grid with no overflow, and
 * puts every style back before returning. `scale` is screen pixels per inch; `maxIn` caps the search.
 */
export function canvasMeasurer(scale: number, maxIn: number, content: ContentMap): MeasureStory {
  return (block, wIn, columns) => {
    const box = document.querySelector<HTMLElement>(`[data-block-id="${CSS.escape(block.id)}"]`)
    const story = box?.querySelector<HTMLElement>('.gz-story')
    if (!box || !story) return null
    const head = story.querySelector<HTMLElement>('.gz-story-head')
    const restorePictures: (() => void)[] = []
    const saved = { w: box.style.width, h: box.style.height, cols: story.style.columnCount, head: head?.style.fontSize, room: story.style.getPropertyValue('--gz-room'), headRoom: story.style.getPropertyValue('--gz-head-room') }
    try {
      box.style.width = `${wIn * scale}px`
      story.style.columnCount = String(columns)
      if (head && typeof block.style.headSizePt === 'number') head.style.fontSize = `${block.style.headSizePt / 9.5}em`
      const fits = (steps: number): boolean => {
        box.style.height = `${steps * GRID_IN * scale}px`
        const candidate = { ...block, wIn, hIn: steps * GRID_IN, style: { ...block.style, columns } }
        restorePictures.push(sizePictures(story, candidate, content))
        setPictureRoom(story)
        return !overflows(story)
      }
      let lo = 2 // 0.25 in
      let hi = Math.max(lo, Math.floor(maxIn / GRID_IN))
      if (!fits(hi)) return hi * GRID_IN + GRID_IN // more than the page holds; Tidy reports it
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2)
        if (fits(mid)) hi = mid
        else lo = mid + 1
      }
      return lo * GRID_IN
    } finally {
      restorePictures[0]?.()
      box.style.width = saved.w
      box.style.height = saved.h
      story.style.columnCount = saved.cols
      if (head) head.style.fontSize = saved.head ?? ''
      story.style.setProperty('--gz-room', saved.room)
      story.style.setProperty('--gz-head-room', saved.headRoom)
    }
  }
}
