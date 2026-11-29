'use client'

import { useState } from 'react'
import type { PublishState } from './publishState'

const longDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { dateStyle: 'long' })

/** The Share panel: the web edition switch, then the link. The link only works while published. */
export function SharePanel({ shareUrl, publish }: { shareUrl: string; publish: PublishState }) {
  const [copied, setCopied] = useState(false)
  const { publishedAt, busy, error } = publish
  const live = typeof publishedAt === 'string'

  const copy = async () => {
    try { await navigator.clipboard.writeText(shareUrl); setCopied(true) } catch { setCopied(false) }
  }

  return (
    <div className="flex flex-col gap-2">
      {publishedAt === undefined && !error && <p aria-live="polite">Checking the web edition…</p>}
      {publishedAt === null && <p>Only you can see this paper. Guests who open the link see &lsquo;Not found&rsquo;.</p>}
      {live && <p>Published on {longDate(publishedAt)}. Anyone with this link can read the paper online (no login).</p>}
      {error && <p role="alert" className="text-bad">{error}</p>}
      {publishedAt !== undefined && (
        <button type="button" className={live ? 'btn self-start' : 'btn btn-primary self-start'} disabled={busy}
          onClick={() => void publish.setPublished(!live)}>
          {live ? 'Unpublish' : 'Publish web edition'}
        </button>
      )}
      <input readOnly value={shareUrl} className={`input font-plex text-xs!${live ? '' : ' opacity-50'}`}
        onFocus={(e) => e.currentTarget.select()} aria-label="Share link" />
      {!live && <p className="text-xs">This link works after you publish.</p>}
      <div className="flex gap-2">
        <button type="button" className="btn" disabled={!live} onClick={copy}>{copied ? 'Copied' : 'Copy link'}</button>
        {live
          ? <a className="btn" href={shareUrl} target="_blank" rel="noreferrer">Open</a>
          : <button type="button" className="btn" disabled>Open</button>}
      </div>
    </div>
  )
}
