import Link from 'next/link'
import { listPublications } from '@/data/publicationRepo'
import { NewPaperForm } from './NewPaperForm'

export const dynamic = 'force-dynamic'

export default async function EditorHome() {
  const papers = await listPublications()
  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="mb-4 text-2xl font-semibold">Your papers</h1>
      <NewPaperForm />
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
