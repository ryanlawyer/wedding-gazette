import { z } from 'zod'
import { getDoc, getRevision } from '@/data/publicationRepo'
import { paperView } from '../projection'
import { defineTool, ToolError } from './define'

export const getPaperTool = defineTool({
  name: 'get_paper',
  title: 'Get a paper',
  description: 'One paper: its theme and revision, and every page (index, name, background) with its boxes. Each box has id, kind, position and size in inches, rotation, locked, z and what it holds (placeholder, text, or a reference to an article, ad, photo, crossword or extra). Story boxes also show `columns` and `headlineSizePt` when they are set, and `dropCap: false` when the drop cap is off.',
  inputSchema: { paperId: z.string().min(1).max(100).describe('A paper id from list_papers') },
  readOnly: true,
  async run({ paperId }) {
    const [doc, revision] = await Promise.all([getDoc(paperId), getRevision(paperId)])
    if (!doc) throw new ToolError('No paper with that id. Use list_papers to see the ids.')
    return paperView(doc, revision)
  },
})
