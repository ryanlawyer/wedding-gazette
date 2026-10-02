'use client'

import { useEffect, useState } from 'react'

/** Formats a timestamp in the viewer's own timezone. The server render shows the UTC time; the browser swaps it in after hydration. */
export function LocalTime({ iso }: { iso: string }) {
  const date = new Date(iso)
  const [text, setText] = useState(() => date.toLocaleString('en-US', { timeZone: 'UTC', timeZoneName: 'short' }))
  useEffect(() => { setText(date.toLocaleString('en-US')) }, [iso]) // eslint-disable-line react-hooks/exhaustive-deps
  return <time dateTime={iso} suppressHydrationWarning>{text}</time>
}
