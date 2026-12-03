/** The grid sizes a crossword may use, smallest first. Odd sizes keep a middle row for the first word. */
export const CROSSWORD_SIZES = [11, 13, 15, 17, 19, 21] as const
export type CrosswordSize = (typeof CROSSWORD_SIZES)[number]

export const DEFAULT_CROSSWORD_SIZE: CrosswordSize = 13
/** The longest answer fits the biggest grid. */
export const MAX_CROSSWORD_SIZE: CrosswordSize = CROSSWORD_SIZES[CROSSWORD_SIZES.length - 1]
export const MIN_ANSWER_LENGTH = 2
export const MAX_ANSWER_LENGTH = MAX_CROSSWORD_SIZE

export const isCrosswordSize = (n: unknown): n is CrosswordSize => CROSSWORD_SIZES.some((s) => s === n)
