import { notFound } from 'next/navigation'
import { getDoc } from '@/data/publicationRepo'
import { Editor } from '@/editor/Editor'

export const dynamic = 'force-dynamic'

export default async function EditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const doc = await getDoc(id)
  if (!doc) notFound()
  return <Editor doc={doc} />
}
