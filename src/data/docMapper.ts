import type { Block, Page, Publication } from '@prisma/client'
import { docSchema } from '@/domain/schema'
import type { PublicationDoc } from '@/domain/types'

export type PublicationRow = Publication & { pages: (Page & { blocks: Block[] })[] }

const toBlock = (b: Block) => ({
  id: b.id, kind: b.kind, xIn: b.xIn, yIn: b.yIn, wIn: b.wIn, hIn: b.hIn,
  rotationDeg: b.rotationDeg, z: b.z, locked: b.locked, style: b.style, content: b.content,
})

/** Relational rows -> validated document. Throws if stored data is corrupt. */
export function toDoc(row: PublicationRow): PublicationDoc {
  const pages = [...row.pages]
    .sort((a, b) => a.index - b.index)
    .map((p) => ({
      id: p.id,
      index: p.index,
      name: p.name ?? undefined,
      background: p.background,
      blocks: [...p.blocks].sort((a, b) => a.z - b.z).map(toBlock),
    }))
  return docSchema.parse({
    id: row.id, slug: row.slug, title: row.title, mastheadText: row.mastheadText,
    pageWidthIn: row.pageWidthIn, pageHeightIn: row.pageHeightIn, bleedIn: row.bleedIn, safeIn: row.safeIn,
    theme: row.theme, brief: row.brief, pages,
  })
}
