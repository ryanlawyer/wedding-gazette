import type { Prisma } from '@prisma/client'
import {
  CONTENT_COLLECTIONS, emptyContentMap, type Ad, type Article, type ContentMap, type ContentOf,
  type Crossword, type Extra, type Photo, type PhotoSource, type PhotoTreatment,
} from '@/domain/content'
import { CREATE_SCHEMAS, PATCH_SCHEMAS, type CreatableType } from '@/domain/contentSchema'
import type { ContentType } from '@/domain/types'
import { prisma } from './prisma'

type Row = Record<string, unknown> & { id: string; publicationId: string }

/** Minimal delegate surface shared by the five content models. */
interface Delegate {
  findMany(args: { where: { publicationId: string } }): Promise<Row[]>
  create(args: { data: Record<string, unknown> }): Promise<Row>
  updateMany(args: { where: { id: string; publicationId: string }; data: Record<string, unknown> }): Promise<{ count: number }>
  deleteMany(args: { where: { id: string; publicationId: string } }): Promise<{ count: number }>
  findFirst(args: { where: { id: string; publicationId: string } }): Promise<Row | null>
}

const delegates: Record<ContentType, Delegate> = {
  article: prisma.article as unknown as Delegate,
  ad: prisma.ad as unknown as Delegate,
  photo: prisma.photo as unknown as Delegate,
  crossword: prisma.crossword as unknown as Delegate,
  extra: prisma.extra as unknown as Delegate,
}

const TO_DOMAIN: { [T in ContentType]: (r: Row) => ContentOf<T> } = {
  article: (r) => ({
    id: r.id, publicationId: r.publicationId, sectionKind: r.sectionKind, headline: r.headline, deck: r.deck,
    byline: r.byline, dateline: r.dateline, body: r.body, pullQuote: r.pullQuote ?? null, status: r.status,
    aiTranscript: r.aiTranscript,
  }) as Article,
  ad: (r) => ({
    id: r.id, publicationId: r.publicationId, adKind: r.adKind, headline: r.headline, body: r.body,
    imagePhotoId: r.imagePhotoId ?? null, style: r.style,
  }) as Ad,
  photo: (r) => ({
    id: r.id, publicationId: r.publicationId, originalKey: r.originalKey, mime: r.mime, widthPx: r.widthPx,
    heightPx: r.heightPx, caption: r.caption, credit: r.credit, variants: r.variants, treatment: r.treatment,
    source: r.source, prompt: r.prompt ?? null, sourcePhotoId: r.sourcePhotoId ?? null,
  }) as Photo,
  crossword: (r) => ({
    id: r.id, publicationId: r.publicationId, size: r.size, symmetric: r.symmetric, seed: r.seed, words: r.words,
    grid: r.grid, placements: r.placements, unplaced: r.unplaced,
  }) as Crossword,
  extra: (r) => ({ id: r.id, publicationId: r.publicationId, extraKind: r.extraKind, data: r.data }) as Extra,
}

const toDomain = <T extends ContentType>(type: T, row: Row): ContentOf<T> => TO_DOMAIN[type](row) as ContentOf<T>

const TYPES = Object.keys(CONTENT_COLLECTIONS) as ContentType[]

export async function listContent(publicationId: string): Promise<ContentMap> {
  const rows = await Promise.all(TYPES.map((t) => delegates[t].findMany({ where: { publicationId } })))
  return TYPES.reduce((map, type, i) => ({
    ...map,
    [CONTENT_COLLECTIONS[type]]: Object.fromEntries(rows[i].map((r) => [r.id, toDomain(type, r)])),
  }), emptyContentMap())
}

export async function createContent<T extends CreatableType>(publicationId: string, type: T, input: unknown): Promise<ContentOf<T>> {
  const data = CREATE_SCHEMAS[type].parse(input) as Record<string, unknown>
  const row = await delegates[type].create({ data: { ...data, publicationId } })
  return toDomain(type, row)
}

export interface PhotoRecordInput {
  id?: string
  originalKey: string
  mime: string
  widthPx: number
  heightPx: number
  variants?: Photo['variants']
  /** Defaults to 'upload' (DB default). AI routes set 'generated' or 'stylized'. */
  source?: PhotoSource
  prompt?: string | null
  sourcePhotoId?: string | null
  caption?: string
  credit?: string
  treatment?: PhotoTreatment
}

/** Photos are created by the upload pipeline or the image routes, never from client JSON. */
export async function createPhotoRecord(publicationId: string, input: PhotoRecordInput): Promise<Photo> {
  const row = await prisma.photo.create({
    data: { ...input, variants: (input.variants ?? {}) as Prisma.InputJsonValue, publicationId },
  })
  return toDomain('photo', row as unknown as Row)
}

export async function updateContent<T extends ContentType>(publicationId: string, type: T, id: string, patch: unknown): Promise<ContentOf<T> | null> {
  const data = PATCH_SCHEMAS[type].parse(patch) as Record<string, unknown>
  const { count } = await delegates[type].updateMany({ where: { id, publicationId }, data })
  if (count === 0) return null
  const row = await delegates[type].findFirst({ where: { id, publicationId } })
  return row ? toDomain(type, row) : null
}

export async function getContentItem<T extends ContentType>(publicationId: string, type: T, id: string): Promise<ContentOf<T> | null> {
  const row = await delegates[type].findFirst({ where: { id, publicationId } })
  return row ? toDomain(type, row) : null
}

export async function deleteContent(publicationId: string, type: ContentType, id: string): Promise<boolean> {
  const { count } = await delegates[type].deleteMany({ where: { id, publicationId } })
  return count > 0
}
