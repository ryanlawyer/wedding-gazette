'use client'

import { useContentStore } from './contentStore'
import { useEditorStore } from './store'

const SAVE_WAIT_MS = 20_000

/**
 * Wait until the document and every story edit have reached the server, for work that reads the saved paper
 * (Polish screenshots, PDF export). Throws a readable message if a save fails or takes too long.
 */
export async function waitUntilSaved(): Promise<void> {
  await useContentStore.getState().flush()
  const deadline = Date.now() + SAVE_WAIT_MS
  for (;;) {
    const { dirty, saveState } = useEditorStore.getState()
    const content = useContentStore.getState()
    if (!dirty && saveState !== 'saving' && !content.hasPending()) return
    if (saveState === 'error' || saveState === 'conflict' || saveState === 'unauthorized' || content.status === 'error' || Date.now() > deadline) {
      throw new Error("Your latest changes haven't saved yet. Wait for Saved in the toolbar, then try again.")
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
}
