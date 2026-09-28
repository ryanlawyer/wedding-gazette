import { claudeFromConnection } from '../claudeProvider'
import { WritingError, type WritingProvider } from '../provider'
import { geminiFromConnection } from './geminiProvider'
import { openaiFromConnection, openrouterFromConnection } from './openaiProvider'

/** A writing provider that can also run a one-shot connection test. Every concrete provider does. */
export interface VerifiableWritingProvider extends WritingProvider {
  verify(): Promise<void>
}

/**
 * Build a writing provider from a stored connection's provider id, decrypted key, and model.
 * Shared by `getProvider` (routing) and the Settings "Test connection" flow. An unknown provider
 * id becomes a friendly `WritingError`.
 */
export function buildWritingProvider(provider: string, apiKey: string, model: string): VerifiableWritingProvider {
  switch (provider) {
    case 'anthropic': return claudeFromConnection(apiKey, model)
    case 'gemini': return geminiFromConnection(apiKey, model)
    case 'openai': return openaiFromConnection(apiKey, model)
    case 'openrouter': return openrouterFromConnection(apiKey, model)
    default:
      throw new WritingError('This writing connection uses a provider that is not available yet. Choose another connection in Settings.')
  }
}
