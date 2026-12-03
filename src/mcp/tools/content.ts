import { z } from 'zod'
import { createContent, getContentItem, updateContent } from '@/data/contentRepo'
import { adCreateSchema, articleCreateSchema, articlePatchSchema, crosswordSize, extraCreateSchema, photoPatchSchema } from '@/domain/contentSchema'
import { normalizeAnswer, place } from '@/domain/crossword/place'
import { CROSSWORD_SIZES, DEFAULT_CROSSWORD_SIZE, isCrosswordSize, MAX_ANSWER_LENGTH, MIN_ANSWER_LENGTH } from '@/domain/crossword/sizes'
import type { ContentType } from '@/domain/types'
import { WEATHER_MAX_DAYS, weatherItemSchema } from '@/domain/weather'
import { defineTool, ToolError } from './define'
import { itemView, paperIdArg, requirePaper } from './paperOps'

const itemIdArg = (what: string) => z.string().min(1).max(100).describe(`The id of the ${what} (from get_content)`)

/** Patch an item that must belong to the paper; the repo scopes the update by paper. */
async function patchItem(paperId: string, type: ContentType, id: string, patch: Record<string, unknown>) {
  if (Object.keys(patch).length === 0) throw new ToolError('Nothing to change: give at least one field.')
  await requirePaper(paperId)
  const item = await updateContent(paperId, type, id, patch)
  if (!item) throw new ToolError(`This paper has no ${type} with that id. Call get_content to see its content.`)
  return { [type]: itemView(type, item) }
}

const noUndefined = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined))

export const writeArticleTool = defineTool({
  name: 'write_article',
  title: 'Write an article',
  description: 'Add a story to the paper in your own words. The body is paragraphs separated by blank lines. Tone: warm and dignified for real stories, deadpan comedy for the joke sections. It is not placed on a page until you use place_content. Returns the new article with its id.',
  inputSchema: { paperId: paperIdArg, ...articleCreateSchema.omit({ aiTranscript: true }).shape },
  readOnly: false,
  async run({ paperId, ...fields }) {
    await requirePaper(paperId)
    return { article: itemView('article', await createContent(paperId, 'article', fields)) }
  },
})

export const updateArticleTool = defineTool({
  name: 'update_article',
  title: 'Edit an article',
  description: 'Change fields of an existing story (only the fields you give). Returns the updated article.',
  inputSchema: { paperId: paperIdArg, articleId: itemIdArg('article'), ...articlePatchSchema.omit({ aiTranscript: true }).shape },
  readOnly: false,
  run: ({ paperId, articleId, ...fields }) => patchItem(paperId, 'article', articleId, noUndefined(fields)),
})

export const writeAdTool = defineTool({
  name: 'write_ad',
  title: 'Write an ad',
  description: 'Add an ad in your own words: display, classified or sponsor. Deadpan comedy suits ads. It is not placed until you use place_content. Returns the new ad with its id.',
  inputSchema: { paperId: paperIdArg, ...adCreateSchema.omit({ imagePhotoId: true, style: true }).shape },
  readOnly: false,
  async run({ paperId, ...fields }) {
    await requirePaper(paperId)
    return { ad: itemView('ad', await createContent(paperId, 'ad', fields)) }
  },
})

export const writeExtraTool = defineTool({
  name: 'write_extra',
  title: 'Write an extra',
  description: 'Add a small boxed feature (weather, horoscope, schedule, menu or index): a title and a list of label and text rows. A weather extra prints as a forecast strip with one panel per row (2 to 5 days): use the label for the day and date ("Fri Jan 15"), and optionally give each row an icon and high and low temperatures. Not placed until you use place_content. Returns the new extra with its id.',
  inputSchema: {
    paperId: paperIdArg,
    extraKind: extraCreateSchema.shape.extraKind,
    title: z.string().max(200),
    items: z.array(weatherItemSchema).max(40),
  },
  readOnly: false,
  async run({ paperId, extraKind, title, items }) {
    await requirePaper(paperId)
    if (extraKind === 'weather' && items.length > WEATHER_MAX_DAYS) throw new ToolError(`A weather extra shows at most ${WEATHER_MAX_DAYS} days: give 1 to ${WEATHER_MAX_DAYS} rows.`)
    const rows = items.map((it) => (extraKind === 'weather' ? noUndefined(it) : { label: it.label, text: it.text }))
    return { extra: itemView('extra', await createContent(paperId, 'extra', { extraKind, data: { title, items: rows } })) }
  },
})

export const setCrosswordCluesTool = defineTool({
  name: 'set_crossword_clues',
  title: 'Set crossword words and clues',
  description: `Set the words and clues of a crossword and lay out its grid. Give each answer (${MIN_ANSWER_LENGTH} letters up to the grid size, at most ${MAX_ANSWER_LENGTH}) with the clue you wrote. Leave crosswordId out to start a new crossword; give it to replace an existing one's words. The first word goes in the middle. Words that cannot fit (including answers longer than the grid) are listed in \`unplaced\`. Returns the crossword.`,
  inputSchema: {
    paperId: paperIdArg,
    crosswordId: itemIdArg('crossword').optional(),
    size: crosswordSize.optional().describe(`Grid size: one of ${CROSSWORD_SIZES.join(', ')}. Default ${DEFAULT_CROSSWORD_SIZE}, or the existing crossword's size`),
    words: z.array(z.object({ answer: z.string().min(2).max(40), clue: z.string().min(1).max(200) })).min(1).max(30),
  },
  readOnly: false,
  async run({ paperId, crosswordId, size, words }) {
    await requirePaper(paperId)
    const existing = crosswordId ? await getContentItem(paperId, 'crossword', crosswordId) : null
    if (crosswordId && !existing) throw new ToolError('This paper has no crossword with that id. Call get_content to see its content.')
    const gridSize = size ?? (existing && isCrosswordSize(existing.size) ? existing.size : DEFAULT_CROSSWORD_SIZE)
    const clean = words.map((w) => ({ answer: normalizeAnswer(w.answer), hint: w.clue, clue: w.clue }))
    const bad = clean.filter((w) => w.answer.length < MIN_ANSWER_LENGTH || w.answer.length > MAX_ANSWER_LENGTH)
    if (bad.length > 0) throw new ToolError(`Every answer needs ${MIN_ANSWER_LENGTH} to ${MAX_ANSWER_LENGTH} letters (A to Z). Check: ${bad.map((w) => w.answer || '(empty)').join(', ')}.`)
    const seed = existing?.seed ?? 1
    const laidOut = place(clean.map((w) => w.answer), { size: gridSize, seed })
    const id = existing?.id ?? (await createContent(paperId, 'crossword', {})).id
    const saved = await updateContent(paperId, 'crossword', id, { words: clean, size: gridSize, seed, ...laidOut })
    return { crossword: saved && itemView('crossword', saved) }
  },
})

export const updatePhotoCaptionTool = defineTool({
  name: 'update_photo_caption',
  title: 'Caption a photo or change its look',
  description: 'Set the caption, credit and/or treatment (the print look: halftone dots, or smooth grayscale; none is plain and still black and white) of a photo in this paper (see get_content for photo ids). Only the fields you give change. Returns the photo.',
  inputSchema: { paperId: paperIdArg, photoId: itemIdArg('photo'), ...photoPatchSchema.shape },
  readOnly: false,
  run: ({ paperId, photoId, ...fields }) => patchItem(paperId, 'photo', photoId, noUndefined(fields)),
})
