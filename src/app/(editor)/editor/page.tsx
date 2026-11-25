import Link from 'next/link'
import { getDoc, listPublications } from '@/data/publicationRepo'
import { PRESET_LABELS } from '@/domain/themes'
import { HomeHeader } from '@/editor/ui/DeskHeader'
import { LocalTime } from '@/editor/ui/LocalTime'
import { PageThumb } from '@/editor/ui/PageThumb'

export const dynamic = 'force-dynamic'

export default async function EditorHome() {
  const summaries = await listPublications()
  const papers = await Promise.all(summaries.map(async (p) => ({ ...p, doc: await getDoc(p.id) })))
  return (
    <>
      <HomeHeader />
      <main className="flex flex-col gap-8 px-4 py-8 sm:px-12 sm:py-12 lg:px-[120px]">
        <div className="flex flex-wrap items-end gap-4 border-b border-rule pb-5 sm:gap-6">
          <div className="flex flex-1 flex-col gap-1.5">
            <span className="eyebrow text-editor-red">On the desk</span>
            <h1 className="font-title text-[34px] font-semibold sm:text-[44px] leading-[1.05] tracking-tight">Your papers</h1>
          </div>
          <Link href="/editor/new" className="btn btn-primary min-h-11! px-5! text-sm!">+ Start a new paper</Link>
        </div>
        <ul className="grid grid-cols-2 gap-4 sm:gap-7 lg:grid-cols-4">
          {papers.map((p) => (
            <li key={p.id}>
              <Link href={`/editor/${p.id}`} className="flex flex-col gap-3 text-ink no-underline">
                {p.doc && (
                  <PageThumb blocks={p.doc.pages[0]?.blocks ?? []} widthIn={p.doc.pageWidthIn} heightIn={p.doc.pageHeightIn}
                    className="w-full shadow-sheet" />
                )}
                <span className="flex flex-col gap-0.5">
                  <span className="font-title text-[19px] font-semibold">{p.title}</span>
                  <span className="text-xs text-muted">
                    {p.doc ? `${PRESET_LABELS[p.doc.theme.preset].name} · ${p.doc.pages.length} pages · ` : ''}Edited <LocalTime iso={p.updatedAt.toISOString()} />
                  </span>
                </span>
              </Link>
            </li>
          ))}
          <li className="flex">
            {/* Repeats the button above for people who look for it here, so it stays out of the tab order and the accessibility tree. */}
            <Link href="/editor/new" aria-hidden tabIndex={-1}
              className="flex min-h-64 flex-1 flex-col items-center justify-center gap-2.5 border-[1.5px] border-dashed border-stone text-body no-underline">
              <span className="font-title text-[40px] leading-none">+</span>
              <span className="text-sm font-semibold">Start a new paper</span>
              <span className="text-xs text-muted">Pick a look, fill in the couple</span>
            </Link>
          </li>
        </ul>
        {papers.length === 0 && <p className="text-sm text-muted">No papers yet. Start your first one above.</p>}
      </main>
    </>
  )
}
