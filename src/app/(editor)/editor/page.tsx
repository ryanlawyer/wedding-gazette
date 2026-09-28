import Link from 'next/link'
import { listPublications } from '@/data/publicationRepo'

export const dynamic = 'force-dynamic'

export default async function EditorHome() {
  const papers = await listPublications()
  return (
    <main className="mx-auto max-w-2xl p-8">
      <div className="mb-4 flex items-baseline justify-between">
        <h1 className="text-2xl font-semibold">Your papers</h1>
        <Link href="/editor/settings" className="text-sm underline">AI settings</Link>
      </div>
      <Link href="/editor/new" className="inline-block rounded bg-black px-4 py-2 text-white">Start a new paper</Link>
      <ul className="mt-6 flex flex-col gap-2">
        {papers.map((p) => (
          <li key={p.id} className="flex items-baseline gap-2">
            <Link className="underline" href={`/editor/${p.id}`}>{p.title}</Link>
            <span className="text-xs text-neutral-500">Edited {p.updatedAt.toLocaleString('en-US')}</span>
          </li>
        ))}
        {papers.length === 0 && <li className="text-neutral-500">No papers yet. Name your first one above.</li>}
      </ul>
    </main>
  )
}
