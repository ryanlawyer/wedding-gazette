import { z } from 'zod'
import { listContent } from '@/data/contentRepo'
import { getDoc } from '@/data/publicationRepo'
import { CONTENT_TYPES } from '@/domain/types'
import { contentView, placedKeys } from '../projection'
import { defineTool, ToolError } from './define'

export const getContentTool = defineTool({
  name: 'get_content',
  title: 'Get a paper\'s content',
  description: 'The stories, ads, extras, crosswords and photos that belong to a paper, whether or not a box uses them. Each item says placed: true when a box holds it. Optionally limit to one type.',
  inputSchema: {
    paperId: z.string().min(1).max(100).describe('A paper id from list_papers'),
    type: z.enum(CONTENT_TYPES).optional().describe('Only this kind of content'),
  },
  readOnly: true,
  async run({ paperId, type }) {
    const doc = await getDoc(paperId)
    if (!doc) throw new ToolError('No paper with that id. Use list_papers to see the ids.')
    return { paperId, ...contentView(await listContent(paperId), placedKeys(doc), type) }
  },
})
