import { notFound } from 'next/navigation'
import { listContent } from '@/data/contentRepo'
import { getDoc } from '@/data/publicationRepo'
import { PrintDocument } from '@/renderer/PrintDocument'

export const dynamic = 'force-dynamic'

export default async function PrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const doc = await getDoc(id)
  if (!doc) notFound()
  return <PrintDocument doc={doc} content={await listContent(id)} />
}
