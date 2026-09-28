import { notFound } from 'next/navigation'
import { listContent } from '@/data/contentRepo'
import { getDoc, getRevision } from '@/data/publicationRepo'
import { Editor } from '@/editor/Editor'

export const dynamic = 'force-dynamic'

export default async function EditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [doc, revision] = await Promise.all([getDoc(id), getRevision(id)])
  if (!doc) notFound()
  const content = await listContent(id)
  return <Editor doc={doc} revision={revision ?? 0} content={content} />
}
