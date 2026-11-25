'use client'

import { useContentStore } from './contentStore'
import { useEditorStore, type SaveState } from './store'

const saveLabel = (saveState: SaveState, dirty: boolean): string => {
  if (saveState === 'saving') return 'Saving…'
  if (saveState === 'error') return 'Save failed — retrying'
  if (saveState === 'conflict') return 'Changed in another tab — reload to continue'
  if (saveState === 'unauthorized') return 'Session expired — log in again to keep saving'
  return dirty ? 'Unsaved changes' : 'Saved'
}

/** The save line, plus Reload or Log in when saving cannot continue. Shared by the desktop toolbar and the phone bar. */
export function SaveStatus({ compact = false }: { compact?: boolean }) {
  const saveState = useEditorStore((s) => s.saveState)
  const dirty = useEditorStore((s) => s.dirty)
  const textStatus = useContentStore((s) => s.status)
  const label = textStatus === 'error' ? 'Text not saved — retrying' : saveLabel(saveState, dirty)
  const saved = label === 'Saved'
  return (
    <>
      <span className={`flex min-w-0 items-center gap-1.5 text-xs ${saved ? 'text-ok' : 'text-body'} ${compact ? 'truncate' : ''}`}
        data-testid="save-state" aria-live="polite">
        {saved && <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden className="shrink-0"><path d="M2 6.5l2.5 2.5L10 3" /></svg>}
        {label}
      </span>
      {saveState === 'conflict' && <button type="button" className="btn shrink-0" onClick={() => window.location.reload()}>Reload</button>}
      {saveState === 'unauthorized' && <a className="btn shrink-0" href="/login" target="_blank" rel="noreferrer">Log in</a>}
    </>
  )
}

/** Shown when another writer (for example the Claude connector) saved this paper. */
export function RemoteChangeNotice({ className = '' }: { className?: string }) {
  const dirty = useEditorStore((s) => s.dirty)
  return (
    <div role="status" data-testid="remote-change" className={`flex items-center gap-3 rounded border border-rule bg-field px-3 py-1 text-xs text-body ${className}`}>
      <span>
        This paper was changed elsewhere (for example by Claude). Reload to see the changes.
        {dirty && ' Reloading discards your unsaved edits.'}
      </span>
      <button type="button" className="btn shrink-0" onClick={() => window.location.reload()}>Reload to see changes</button>
    </div>
  )
}
