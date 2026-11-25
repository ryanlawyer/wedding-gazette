import Link from 'next/link'

const GEAR = (
  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
    <circle cx="8" cy="8" r="2.2" />
    <path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4" />
  </svg>
)

/** Top bar of the paper list: the nameplate on the left, AI settings on the right. */
export function HomeHeader() {
  return (
    <header className="double-rule flex h-14 items-center gap-3 bg-panel px-4 sm:gap-5 sm:px-12">
      <span className="font-title text-xl font-bold">The Gazette</span>
      <span className="eyebrow">Desk</span>
      <div className="flex-1" />
      <Link href="/editor/settings" className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">{GEAR}AI settings</Link>
    </header>
  )
}

/** Top bar of the sub-pages (new paper, settings): a way back and the centered nameplate. */
export function BackHeader() {
  return (
    <header className="double-rule flex h-14 items-center gap-3 bg-panel px-4 sm:gap-5 sm:px-12">
      <Link href="/editor" className="w-[100px] shrink-0 text-[13px] font-semibold text-ink">&larr; Your papers</Link>
      <div className="flex-1 text-center font-title text-xl font-bold">The Gazette</div>
      <span className="hidden w-[100px] sm:block" />
    </header>
  )
}
