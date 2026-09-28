import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addBlock, createDoc, newBlock } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { useEditorStore } from './store'
import { save, useAutosave } from './useAutosave'

const okResponse = () => new Response(JSON.stringify({ success: true, data: { savedAt: 'now' } }), { status: 200 })
const addAd = (prefix: string) => useEditorStore.getState().apply((d) => addBlock(d, 'id-1', newBlock('ad', {}, sequentialIds(prefix))))

beforeEach(() => {
  vi.useFakeTimers()
  useEditorStore.getState().load(createDoc({ slug: 's', title: 'T' }, sequentialIds()))
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('save', () => {
  it('PUTs the doc and marks saved', async () => {
    const fetchFn = vi.fn(async () => okResponse())
    const id = useEditorStore.getState().doc!.id
    addAd('b')
    const result = await save(useEditorStore.getState().doc!, fetchFn as unknown as typeof fetch)
    expect(result).toBe('saved')
    expect(fetchFn).toHaveBeenCalledWith(`/api/publications/${id}/doc`, expect.objectContaining({ method: 'PUT' }))
    expect(useEditorStore.getState()).toMatchObject({ dirty: false, saveState: 'saved' })
  })
  it('does not mark saved when an edit happened during the request', async () => {
    let resolve!: (r: Response) => void
    const fetchFn = vi.fn(() => new Promise<Response>((r) => { resolve = r }))
    addAd('b')
    const pending = save(useEditorStore.getState().doc!, fetchFn as unknown as typeof fetch)
    addAd('c')
    resolve(okResponse())
    expect(await pending).toBe('stale')
    expect(useEditorStore.getState()).toMatchObject({ dirty: true, saveState: 'idle' })
  })
  it('marks error on a failed response and keeps dirty', async () => {
    const fetchFn = vi.fn(async () => new Response('{}', { status: 500 }))
    addAd('b')
    expect(await save(useEditorStore.getState().doc!, fetchFn as unknown as typeof fetch)).toBe('error')
    expect(useEditorStore.getState()).toMatchObject({ dirty: true, saveState: 'error' })
  })
  it('marks error when the network throws', async () => {
    const fetchFn = vi.fn(async () => { throw new TypeError('offline') })
    addAd('b')
    expect(await save(useEditorStore.getState().doc!, fetchFn as unknown as typeof fetch)).toBe('error')
    expect(useEditorStore.getState().saveState).toBe('error')
  })
})

describe('useAutosave', () => {
  it('debounces and saves once after the delay', async () => {
    const fetchFn = vi.fn(async () => okResponse())
    vi.stubGlobal('fetch', fetchFn)
    renderHook(() => useAutosave(1500))
    act(() => addAd('b'))
    act(() => addAd('c'))
    await act(async () => { await vi.advanceTimersByTimeAsync(1499) })
    expect(fetchFn).not.toHaveBeenCalled()
    await act(async () => { await vi.advanceTimersByTimeAsync(2) })
    expect(fetchFn).toHaveBeenCalledTimes(1)
    expect(useEditorStore.getState().dirty).toBe(false)
  })
  it('retries after an error using the retry delay', async () => {
    const fetchFn = vi.fn()
      .mockResolvedValueOnce(new Response('{}', { status: 500 }))
      .mockResolvedValueOnce(okResponse())
    vi.stubGlobal('fetch', fetchFn)
    renderHook(() => useAutosave(100, 1000))
    act(() => addAd('b'))
    await act(async () => { await vi.advanceTimersByTimeAsync(101) })
    expect(useEditorStore.getState().saveState).toBe('error')
    // first save fired at t=100 and failed; the retry is due at t=1100
    await act(async () => { await vi.advanceTimersByTimeAsync(998) })
    expect(fetchFn).toHaveBeenCalledTimes(1)
    await act(async () => { await vi.advanceTimersByTimeAsync(2) })
    expect(fetchFn).toHaveBeenCalledTimes(2)
    expect(useEditorStore.getState()).toMatchObject({ dirty: false, saveState: 'saved' })
  })
})
