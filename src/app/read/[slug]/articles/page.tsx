import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { listContent } from '@/data/contentRepo'
import { themeCssVars } from '@/domain/themes'
import { placedArticles } from '@/reader/articles'
import { findPublishedDoc } from '@/reader/publicPaper'
import { publicView } from '@/reader/publicView'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const doc = await findPublishedDoc((await params).slug)
  return { title: doc ? `${doc.mastheadText} — Articles` : 'Articles', robots: { index: false } }
}

const paragraphs = (body: string) => body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)

export default async function ArticlesPage({ params }: { params: Promise<{ slug: string }> }) {
  const found = await findPublishedDoc((await params).slug)
  if (!found) notFound()
  const { doc, content } = publicView(found, await listContent(found.id))
  const items = placedArticles(doc, content)
  return (
    <main className="gz-page mx-auto max-w-2xl px-4 py-6" data-era={doc.theme.preset}
      style={{ ...themeCssVars(doc.theme), background: doc.theme.paper, color: doc.theme.ink, fontSize: '1.33px' } as React.CSSProperties}>
      <header className="mb-6 border-b-4 border-current pb-2 text-center">
        <h1 style={{ fontFamily: 'var(--gz-font-masthead)', fontSize: '28em', lineHeight: 1 }}>{doc.mastheadText}</h1>
        <Link href={`/read/${doc.slug}`} style={{ fontFamily: 'var(--gz-font-sans)', fontSize: '10em' }} className="underline">See the pages</Link>
      </header>
      {items.length === 0 && <p style={{ fontSize: '12em' }}>No stories yet.</p>}
      {items.map(({ article, page }) => (
        <article key={article.id} className="mb-8 border-b border-current pb-6">
          <p style={{ fontFamily: 'var(--gz-font-sans)', fontSize: '9em', textTransform: 'uppercase' }}>Page {page}</p>
          <h2 className="gz-story-head" style={{ fontSize: '26em' }}>{article.headline}</h2>
          {article.deck && <p className="gz-deck" style={{ fontSize: '13em' }}>{article.deck}</p>}
          {article.byline && <p className="gz-byline" style={{ fontSize: '9em' }}>{article.byline}</p>}
          <div style={{ fontSize: '12em', lineHeight: 1.55 }}>
            {paragraphs(article.body).map((p, i) => <p key={i} style={{ marginBottom: '0.8em' }}>{p}</p>)}
          </div>
        </article>
      ))}
    </main>
  )
}
