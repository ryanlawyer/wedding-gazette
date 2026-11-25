'use client'

import { useSyncExternalStore } from 'react'

/** Below Tailwind's `md` breakpoint, or a phone turned sideways (short touch screen), the editor uses the phone layout. */
export const PHONE_QUERY = '(max-width: 767px), (max-height: 500px) and (pointer: coarse)'

const hasMatchMedia = () => typeof window.matchMedia === 'function'

const subscribe = (onChange: () => void) => {
  if (!hasMatchMedia()) return () => {}
  const mq = window.matchMedia(PHONE_QUERY)
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}

/** True on narrow screens. Always false on the server and in environments without matchMedia. */
export function useIsPhone(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => hasMatchMedia() && window.matchMedia(PHONE_QUERY).matches,
    () => false,
  )
}
