import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDoc } from '@/domain/doc'
import { sequentialIds } from '@/domain/ids'
import { useEditorStore } from './store'
import { REMOTE_POLL_MS, useRemoteChanges } from './useRemoteChanges'

const revisionResponse = (revision: number) => new Response(JSON.stringify({ success: true, data: { revision }, error: null }), { status: 200 })

// Lets the pending fetch promise chain settle after a timer fires.
const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })

beforeEach(() => {
  vi.useFakeTimers()
  useEditorStore.getState().load(createDoc({ slug: 's', title: 'T' }, sequentialIds()), 3)
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('useRemoteChanges', () => {
  it('flags a newer saved revision at the next poll', async () => {
    const fetchFn = vi.fn(async () => revisionResponse(4))
    vi.stubGlobal('fetch', fetchFn)
    const { result } = renderHook(() => useRemoteChanges())
    expect(result.current).toBe(false)
    await tick(REMOTE_POLL_MS)
    expect(fetchFn).toHaveBeenCalledWith(`/api/publications/${useEditorStore.getState().doc!.id}/revision`, expect.anything())
    expect(result.current).toBe(true)
  })
  it('stays quiet when the revision is the same', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => revisionResponse(3)))
    const { result } = renderHook(() => useRemoteChanges())
    await tick(REMOTE_POLL_MS)
    expect(result.current).toBe(false)
  })
  it('does not poll while a save is in flight', async () => {
    const fetchFn = vi.fn(async () => revisionResponse(4))
    vi.stubGlobal('fetch', fetchFn)
    const { result } = renderHook(() => useRemoteChanges())
    act(() => useEditorStore.getState().markSaving())
    await tick(REMOTE_POLL_MS * 2)
    expect(fetchFn).not.toHaveBeenCalled()
    expect(result.current).toBe(false)
  })
  it('ignores a poll that returns the revision our own save just produced', async () => {
    let resolve!: (r: Response) => void
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((r) => { resolve = r })))
    const { result } = renderHook(() => useRemoteChanges())
    await tick(REMOTE_POLL_MS)
    // The poll is in flight when our save lands and advances the revision.
    act(() => useEditorStore.getState().markSaved(4))
    await act(async () => { resolve(revisionResponse(4)) })
    expect(result.current).toBe(false)
  })
  it('drops a poll answered while a save is in flight', async () => {
    let resolve!: (r: Response) => void
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((r) => { resolve = r })))
    const { result } = renderHook(() => useRemoteChanges())
    await tick(REMOTE_POLL_MS)
    act(() => useEditorStore.getState().markSaving())
    await act(async () => { resolve(revisionResponse(4)) })
    expect(result.current).toBe(false)
  })
  it('does not poll while the tab is hidden', async () => {
    const fetchFn = vi.fn(async () => revisionResponse(4))
    vi.stubGlobal('fetch', fetchFn)
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    renderHook(() => useRemoteChanges())
    await tick(REMOTE_POLL_MS * 2)
    expect(fetchFn).not.toHaveBeenCalled()
    visibility.mockRestore()
  })
  it('checks right away when the window regains focus', async () => {
    const fetchFn = vi.fn(async () => revisionResponse(4))
    vi.stubGlobal('fetch', fetchFn)
    const { result } = renderHook(() => useRemoteChanges())
    await act(async () => { window.dispatchEvent(new Event('focus')) })
    expect(fetchFn).toHaveBeenCalledTimes(1)
    expect(result.current).toBe(true)
  })
  it('clears once the editor catches up to that revision', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => revisionResponse(4)))
    const { result } = renderHook(() => useRemoteChanges())
    await tick(REMOTE_POLL_MS)
    expect(result.current).toBe(true)
    act(() => useEditorStore.getState().load(useEditorStore.getState().doc!, 4))
    expect(result.current).toBe(false)
  })
})
