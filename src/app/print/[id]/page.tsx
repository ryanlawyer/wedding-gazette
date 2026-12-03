import { notFound } from 'next/navigation'
import { listContent } from '@/data/contentRepo'
import { getDoc } from '@/data/publicationRepo'
import { parsePrintFormat } from '@/export/printFormat'
import { PrintDocument } from '@/renderer/PrintDocument'

export const dynamic = 'force-dynamic'

export default async function PrintPage({ params, searchParams }: {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { id } = await params
  const format = parsePrintFormat((await searchParams).format)
  const doc = await getDoc(id)
  if (!doc) notFound()
  return <PrintDocument doc={doc} content={await listContent(id)} format={format} />
}
