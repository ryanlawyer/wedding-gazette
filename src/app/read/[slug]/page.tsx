import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { listContent } from '@/data/contentRepo'
import { getDocBySlug } from '@/data/publicationRepo'
import { Flipbook } from '@/reader/Flipbook'
import { publicView } from '@/reader/publicView'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const doc = await getDocBySlug((await params).slug)
  return { title: doc?.mastheadText || 'Wedding Gazette', robots: { index: false } }
}

export default async function ReadPage({ params }: { params: Promise<{ slug: string }> }) {
  const doc = await getDocBySlug((await params).slug)
  if (!doc) notFound()
  const view = publicView(doc, await listContent(doc.id))
  return <Flipbook doc={view.doc} content={view.content} />
}
