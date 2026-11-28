import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyContentMap, type Article } from '@/domain/content'
import { addBlock, createDoc, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { useContentStore } from './contentStore'
import { exportPublication } from './exportActions'
import { useEditorStore } from './store'
import { save } from './useAutosave'

const article: Article = {
  id: 'a1', publicationId: 'p1', sectionKind: 'profile', headline: 'Old', deck: '', byline: '', dateline: '',
  body: '', pullQuote: null, status: 'draft', aiTranscript: [],
}
const exportData = { findings: [], pageCount: 4, pdfUrl: '/pdf' }
const ok = (data: unknown) => new Response(JSON.stringify({ success: true, data }), { status: 200 })
const addAd = (prefix: string) => useEditorStore.getState().apply((d) => addBlock(d, 'id-1', newBlock('ad', {}, sequentialIds(prefix))))

/** A fetch whose PUT and PATCH answers the test releases by hand; the export POST answers at once. */
function controlledFetch() {
  const held: Array<{ method: string; release: (r: Response) => void }> = []
  const fn = vi.fn((_url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    if (method === 'POST') return Promise.resolve(ok(exportData))
    return new Promise<Response>((release) => { held.push({ method, release }) })
  })
  const calls = (method: string) => fn.mock.calls.filter(([, init]) => init?.method === method)
  return { fn, held, calls }
}

beforeEach(() => {
  vi.useFakeTimers()
  useEditorStore.getState().load(createDoc({ slug: 's', title: 'T' }, sequentialIds()), 3)
  useContentStore.getState().setAll('p1', { ...emptyContentMap(), articles: { a1: article } })
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('exportPublication', () => {
  it('waits for a story edit that is already on its way to the server', async () => {
    const f = controlledFetch()
    vi.stubGlobal('fetch', f.fn)
    useContentStore.getState().patch('article', 'a1', { headline: 'New' })
    await vi.advanceTimersByTimeAsync(900) // the PATCH is now in flight
    expect(f.calls('PATCH')).toHaveLength(1)
    const done = exportPublication('p1')
    await vi.advanceTimersByTimeAsync(1_000)
    expect(f.calls('POST')).toHaveLength(0)
    f.held[0].release(ok({ ...article, headline: 'New' }))
    await vi.advanceTimersByTimeAsync(500)
    await expect(done).resolves.toEqual(exportData)
    expect(f.calls('POST')).toHaveLength(1)
  })

  it('waits for an autosave in flight and sends no second PUT', async () => {
    const f = controlledFetch()
    vi.stubGlobal('fetch', f.fn)
    addAd('b')
    void save(useEditorStore.getState().doc!) // the autosave PUT, still in flight
    const done = exportPublication('p1')
    await vi.advanceTimersByTimeAsync(1_000)
    expect(f.calls('PUT')).toHaveLength(1)
    expect(f.calls('POST')).toHaveLength(0)
    f.held[0].release(ok({ revision: 4 }))
    await vi.advanceTimersByTimeAsync(500)
    await expect(done).resolves.toEqual(exportData)
    expect(f.calls('PUT')).toHaveLength(1)
    expect(useEditorStore.getState()).toMatchObject({ dirty: false, saveState: 'saved', revision: 4 })
  })

  it('stops with a readable message when the save fails, and does not export', async () => {
    const fn = vi.fn(async (_url: string, init?: RequestInit) =>
      init?.method === 'PUT' ? new Response('{}', { status: 500 }) : ok(exportData))
    vi.stubGlobal('fetch', fn)
    addAd('b')
    const done = exportPublication('p1')
    const caught = done.catch((e: Error) => e)
    await vi.advanceTimersByTimeAsync(1_000)
    const error = await caught
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toMatch(/haven't saved yet/)
    expect(fn.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(0)
  })
})
