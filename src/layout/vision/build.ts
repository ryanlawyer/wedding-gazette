import { claudeVision } from './claude'
import { geminiVision } from './gemini'
import { openaiVision } from './openai'
import type { PageContext } from './schemas'
import { testPng } from './testImage'
import { VisionError, type VisionProvider } from './types'

/** Build a vision provider from a stored connection's provider id, decrypted key, and model. */
export function buildVisionProvider(provider: string, apiKey: string, model: string): VisionProvider {
  switch (provider) {
    case 'anthropic': return claudeVision(apiKey, model)
    case 'gemini': return geminiVision(apiKey, model)
    case 'openai': return openaiVision(apiKey, model)
    default: throw new VisionError('This vision connection uses a provider that is not available yet. Choose another connection in Settings.')
  }
}

const EMPTY_PAGE: PageContext = { pageWidthIn: 11, pageHeightIn: 17, safeIn: 0.375, blocks: [] }

/** One tiny real vision call with a small generated image, for the Settings "Test" button. */
export async function verifyVision(provider: string, apiKey: string, model: string): Promise<void> {
  await buildVisionProvider(provider, apiKey, model).critiquePage(testPng(), EMPTY_PAGE)
}
