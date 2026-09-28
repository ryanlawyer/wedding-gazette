import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyContentMap, type Article } from '@/domain/content'
import { useContentStore } from './contentStore'

const article: Article = {
  id: 'a1', publicationId: 'p1', sectionKind: 'profile', headline: 'Old', deck: '', byline: '', dateline: '',
  body: '', pullQuote: null, status: 'draft', aiTranscript: [],
}
const ok = (data: unknown, status = 200) => new Response(JSON.stringify({ success: true, data }), { status })

beforeEach(() => {
  vi.useFakeTimers()
  useContentStore.getState().setAll('p1', { ...emptyContentMap(), articles: { a1: article } })
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('content store', () => {
  it('applies a patch immediately and sends one debounced PATCH', async () => {
    const fetchFn = vi.fn(async (_url: string, _init: RequestInit) => ok({ ...article, headline: 'Newest' }))
    vi.stubGlobal('fetch', fetchFn)
    useContentStore.getState().patch('article', 'a1', { headline: 'New' })
    useContentStore.getState().patch('article', 'a1', { headline: 'Newest' })
    expect(useContentStore.getState().content.articles.a1.headline).toBe('Newest')
    await vi.advanceTimersByTimeAsync(900)
    expect(fetchFn).toHaveBeenCalledTimes(1)
    expect(JSON.parse(String(fetchFn.mock.calls[0][1].body))).toEqual({ headline: 'Newest' })
  })
  it('keeps a failed patch and retries it, then reports saved', async () => {
    const fetchFn = vi.fn()
      .mockResolvedValueOnce(new Response('{}', { status: 500 }))
      .mockResolvedValue(ok({ ...article, headline: 'Kept' }))
    vi.stubGlobal('fetch', fetchFn)
    useContentStore.getState().patch('article', 'a1', { headline: 'Kept' })
    await vi.advanceTimersByTimeAsync(900)
    expect(useContentStore.getState().status).toBe('error')
    expect(useContentStore.getState().hasPending()).toBe(true)
    await vi.advanceTimersByTimeAsync(5_100)
    expect(fetchFn).toHaveBeenCalledTimes(2)
    expect(JSON.parse(String(fetchFn.mock.calls[1][1].body))).toEqual({ headline: 'Kept' })
    expect(useContentStore.getState()).toMatchObject({ status: 'idle' })
    expect(useContentStore.getState().hasPending()).toBe(false)
  })
  it('flush sends pending edits right away', async () => {
    const fetchFn = vi.fn(async (_url: string, _init: RequestInit) => ok(article))
    vi.stubGlobal('fetch', fetchFn)
    useContentStore.getState().patch('article', 'a1', { body: 'Last words' })
    await useContentStore.getState().flush()
    expect(fetchFn).toHaveBeenCalledTimes(1)
    expect(useContentStore.getState().hasPending()).toBe(false)
  })
  it('creates content through the API and adds it to the map', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ok({ ...article, id: 'a2' }, 201)))
    const created = await useContentStore.getState().create('article', { sectionKind: 'profile' })
    expect(created.id).toBe('a2')
    expect(useContentStore.getState().content.articles.a2).toBeDefined()
  })
})
