import type { Prisma } from '@prisma/client'
import { createDoc } from '@/domain/doc'
import { applyPreset } from '@/domain/themes'
import { slugify } from '@/domain/slug'
import type { Block, EraPreset, PublicationDoc } from '@/domain/types'
import { toDoc } from './docMapper'
import { prisma } from './prisma'

const json = (v: unknown): Prisma.InputJsonValue => v as Prisma.InputJsonValue

const include = { pages: { include: { blocks: true } } } as const

export interface PublicationSummary {
  id: string
  slug: string
  title: string
  updatedAt: Date
}

export interface NewPublicationInput {
  title: string
  mastheadText?: string
  brief?: Record<string, string>
  preset?: EraPreset
}

export async function createPublication(input: NewPublicationInput): Promise<PublicationDoc> {
  const title = input.title.trim()
  if (!title) throw new Error('Title is required')
  const base = createDoc({ slug: slugify(title), title, mastheadText: input.mastheadText?.trim() || title })
  const withLook = input.preset ? applyPreset(base, input.preset) : base
  const draft = { ...withLook, brief: { ...(input.brief ?? {}) } }
  const row = await prisma.publication.create({
    data: {
      id: draft.id, slug: draft.slug, title: draft.title, mastheadText: draft.mastheadText,
      pageWidthIn: draft.pageWidthIn, pageHeightIn: draft.pageHeightIn, bleedIn: draft.bleedIn, safeIn: draft.safeIn,
      theme: json(draft.theme), brief: json(draft.brief),
      pages: { create: draft.pages.map((p) => ({ id: p.id, index: p.index, background: p.background })) },
    },
    include,
  })
  return toDoc(row)
}

export async function getDoc(id: string): Promise<PublicationDoc | null> {
  const row = await prisma.publication.findUnique({ where: { id }, include })
  return row ? toDoc(row) : null
}

/**
 * The paper with this slug plus its publish time. Public routes never call this directly:
 * they go through `findPublishedDoc` in `src/reader/publicPaper.ts`, which applies the publish check.
 */
export async function getReaderDocBySlug(slug: string): Promise<{ doc: PublicationDoc; publishedAt: Date | null } | null> {
  const row = await prisma.publication.findUnique({ where: { slug }, include })
  return row ? { doc: toDoc(row), publishedAt: row.publishedAt } : null
}

/** When the web edition went public: null when private, undefined when no paper has this id. */
export async function getPublishedAt(id: string): Promise<Date | null | undefined> {
  const row = await prisma.publication.findUnique({ where: { id }, select: { publishedAt: true } })
  return row ? row.publishedAt : undefined
}

/** Publish now or make private. Returns the new publish time, or undefined when no paper has this id. */
export async function setPublished(id: string, published: boolean): Promise<Date | null | undefined> {
  const publishedAt = published ? new Date() : null
  const { count } = await prisma.publication.updateMany({ where: { id }, data: { publishedAt } })
  return count === 0 ? undefined : publishedAt
}

export async function listPublications(): Promise<PublicationSummary[]> {
  return prisma.publication.findMany({ select: { id: true, slug: true, title: true, updatedAt: true }, orderBy: { updatedAt: 'desc' } })
}

const blockRow = (b: Block, pageId: string): Prisma.BlockCreateManyInput => ({
  id: b.id, pageId, kind: b.kind, xIn: b.xIn, yIn: b.yIn, wIn: b.wIn, hIn: b.hIn,
  rotationDeg: b.rotationDeg, z: b.z, locked: b.locked, style: json(b.style), content: json(b.content),
})

export class OwnershipError extends Error {}

/** Page or block ids in `doc` that already belong to a different publication. */
async function foreignIds(doc: PublicationDoc, pageIds: string[], blockIds: string[]): Promise<string[]> {
  const [pages, blocks] = await Promise.all([
    prisma.page.findMany({ where: { id: { in: pageIds }, publicationId: { not: doc.id } }, select: { id: true } }),
    prisma.block.findMany({ where: { id: { in: blockIds }, page: { publicationId: { not: doc.id } } }, select: { id: true } }),
  ])
  return [...pages, ...blocks].map((r) => r.id)
}

/**
 * Persist the whole document. Blocks are replaced wholesale (nothing references
 * a block row), which keeps the write to a fixed handful of queries.
 */
export class ConflictError extends Error {}

export async function getRevision(id: string): Promise<number | null> {
  const row = await prisma.publication.findUnique({ where: { id }, select: { revision: true } })
  return row?.revision ?? null
}

/** When `baseRevision` is given, the save only applies if nobody saved since (else ConflictError). Returns the new revision. */
export async function saveDoc(doc: PublicationDoc, baseRevision?: number): Promise<number> {
  const pageIds = doc.pages.map((p) => p.id)
  const blocks = doc.pages.flatMap((p) => p.blocks.map((b) => blockRow(b, p.id)))
  const foreign = await foreignIds(doc, pageIds, blocks.map((b) => String(b.id)))
  if (foreign.length > 0) throw new OwnershipError('Document references pages or blocks from another paper.')
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.publication.updateMany({
      where: { id: doc.id, ...(baseRevision === undefined ? {} : { revision: baseRevision }) },
      data: {
        title: doc.title, mastheadText: doc.mastheadText,
        pageWidthIn: doc.pageWidthIn, pageHeightIn: doc.pageHeightIn, bleedIn: doc.bleedIn, safeIn: doc.safeIn,
        theme: json(doc.theme), brief: json(doc.brief), revision: { increment: 1 },
      },
    })
    if (count === 0) throw new ConflictError('This paper was changed somewhere else. Reload to get the latest version.')
    await tx.page.deleteMany({ where: { publicationId: doc.id, id: { notIn: pageIds } } })
    for (const page of doc.pages) {
      await tx.page.upsert({
        where: { id: page.id },
        create: { id: page.id, publicationId: doc.id, index: page.index, name: page.name ?? null, background: page.background },
        update: { index: page.index, name: page.name ?? null, background: page.background },
      })
    }
    await tx.block.deleteMany({ where: { page: { publicationId: doc.id } } })
    if (blocks.length > 0) await tx.block.createMany({ data: blocks })
    const saved = await tx.publication.findUniqueOrThrow({ where: { id: doc.id }, select: { revision: true } })
    return saved.revision
  }, { timeout: 15_000 })
}
