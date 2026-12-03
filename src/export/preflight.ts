import { getContent, resolveRef, type ContentMap, type Photo } from '@/domain/content'
import { inlinePhotosOf, type InlinePhoto } from '@/domain/inlinePhoto'
import type { Block, PublicationDoc } from '@/domain/types'
import { DPI_FLOOR, effectiveDpi } from '@/photos/dpi'

export interface Finding {
  severity: 'error' | 'warning'
  message: string
  page?: number
}

const outsideTrim = (b: Block, doc: PublicationDoc): boolean =>
  b.xIn < 0 || b.yIn < 0 || b.xIn + b.wIn > doc.pageWidthIn || b.yIn + b.hIn > doc.pageHeightIn

/** Print dpi of a picture inside a story box: its share of one column, at the photo's own aspect ratio. */
function inlinePhotoDpi(b: Block, inline: InlinePhoto, content: ContentMap): number | null {
  const photo = getContent(content, 'photo', inline.photoId)
  if (!photo || !photo.widthPx) return null
  const columns = typeof b.style.columns === 'number' && b.style.columns > 0 ? b.style.columns : 2
  const wIn = (b.wIn / columns) * (inline.widthPct / 100)
  return effectiveDpi(photo, wIn, wIn * (photo.heightPx / photo.widthPx))
}

/**
 * Checks before printing. `overflowCount` is the number of stories whose text
 * does not fit their box, measured in the rendered print page.
 */
export function preflight(doc: PublicationDoc, content: ContentMap, overflowCount: number): Finding[] {
  const findings: Finding[] = []
  if (doc.pages.length % 4 !== 0) {
    findings.push({ severity: 'error', message: `Printed papers need a multiple of 4 pages; this one has ${doc.pages.length}.` })
  }
  if (!doc.pages[0]?.blocks.some((b) => b.kind === 'masthead')) {
    findings.push({ severity: 'warning', message: 'Page 1 has no masthead.', page: 1 })
  }
  for (const page of doc.pages) {
    const n = page.index + 1
    for (const b of page.blocks) {
      if (outsideTrim(b, doc)) findings.push({ severity: 'warning', message: `A ${b.kind} on page ${n} runs past the edge and will be cut off.`, page: n })
      for (const inline of inlinePhotosOf(b)) {
        const inlineDpi = inlinePhotoDpi(b, inline, content)
        if (inlineDpi !== null && inlineDpi < DPI_FLOOR) {
          findings.push({ severity: 'warning', message: `A picture in a story on page ${n} is only ${inlineDpi} dpi and will print blurry.`, page: n })
        }
      }
      if (b.kind !== 'photo') continue
      const photo = resolveRef(content, b) as Photo | undefined
      if (!photo) continue
      const dpi = effectiveDpi(photo, b.wIn, b.hIn)
      if (dpi < DPI_FLOOR) findings.push({ severity: 'warning', message: `A photo on page ${n} is only ${dpi} dpi and will print blurry.`, page: n })
    }
  }
  if (overflowCount > 0) {
    findings.push({ severity: 'warning', message: `${overflowCount} ${overflowCount === 1 ? 'story' : 'stories'} have more text than fits. Use "Fit the box" or enlarge the box.` })
  }
  return findings
}
