import { getProvider } from '@/ai/getProvider'
import { ImageError } from '@/ai/images/provider'
import { WritingError, type WritingProvider } from '@/ai/provider'
import type { ContentMap } from '@/domain/content'
import type { ContentItem } from '@/layout/schemas'
import { logProviderFailure } from '@/lib/providerLog'
import { ToolError } from './define'

/**
 * Run an AI call. A provider failure (writing, image or vision) becomes a ToolError with its plain message,
 * and is logged without the provider's own text. Everything else passes through untouched.
 */
export async function guardProvider<T>(tool: string, run: () => Promise<T>): Promise<T> {
  try {
    return await run()
  } catch (err) {
    // VisionError extends WritingError.
    if (err instanceof WritingError || err instanceof ImageError) {
      logProviderFailure('[provider-failure]', err, { route: `mcp/${tool}` })
      throw new ToolError(err.message)
    }
    throw err
  }
}

export async function writingProvider(): Promise<WritingProvider> {
  const provider = await getProvider()
  if (!provider) throw new ToolError('AI writing is not configured. The operator can add a connection on the Gazette desk Settings page.')
  return provider
}

const words = (text: string): number => text.split(/\s+/).filter(Boolean).length

/** What the model needs to choose content: ids, types, section kinds, headlines, word counts. No full text. */
export function contentItems(content: ContentMap, skip: ReadonlySet<string> = new Set()): ContentItem[] {
  const items: ContentItem[] = [
    ...Object.values(content.articles).map((a) => ({ id: a.id, type: 'article' as const, sectionKind: a.sectionKind, headline: a.headline.slice(0, 300), words: words(a.body) })),
    ...Object.values(content.photos).map((p) => ({ id: p.id, type: 'photo' as const, headline: p.caption.slice(0, 300) })),
    ...Object.values(content.ads).map((a) => ({ id: a.id, type: 'ad' as const, headline: a.headline.slice(0, 300) })),
    ...Object.values(content.extras).map((e) => ({ id: e.id, type: 'extra' as const })),
    ...Object.values(content.crosswords).map((c) => ({ id: c.id, type: 'crossword' as const })),
  ]
  return items.filter((i) => !skip.has(i.id)).slice(0, 500)
}

/** Ids of every content item some box already holds. */
export const placedIds = (doc: { pages: { blocks: { content: { type: string; contentId?: string } }[] }[] }): Set<string> =>
  new Set(doc.pages.flatMap((p) => p.blocks).flatMap((b) => (b.content.type === 'ref' && b.content.contentId ? [b.content.contentId] : [])))
