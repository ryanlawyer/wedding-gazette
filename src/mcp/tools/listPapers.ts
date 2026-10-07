import { getDoc, listPublications } from '@/data/publicationRepo'
import { paperSummary } from '../projection'
import { defineTool } from './define'

export const listPapersTool = defineTool({
  name: 'list_papers',
  title: 'List papers',
  description: 'List every paper on the Gazette desk: id, title, era, page count and last-updated time (newest first).',
  inputSchema: {},
  readOnly: true,
  async run() {
    const summaries = await listPublications()
    const docs = await Promise.all(summaries.map((s) => getDoc(s.id)))
    const papers = summaries.flatMap((s, i) => (docs[i] ? [paperSummary(docs[i], s.updatedAt)] : []))
    return { papers }
  },
})
