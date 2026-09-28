import { decryptKey } from '@/settings/crypto'
import { getImageConnection } from '@/settings/settingsRepo'
import { fakeImageProvider } from './fakeProvider'
import { GeminiImageProvider } from './geminiProvider'
import { OpenAiImageProvider } from './openaiProvider'
import { ImageError, type ImageProvider } from './provider'

/**
 * Resolve the image provider. Order:
 *   1. `AI_PROVIDER=fake` — the offline test switch, always first.
 *   2. the image connection chosen in Settings.
 *   3. null — image generation is off (route returns 503).
 * A connection whose provider cannot make images, or whose key cannot be decrypted, throws an `ImageError`.
 */
export async function getImageProvider(): Promise<ImageProvider | null> {
  if (process.env.AI_PROVIDER === 'fake') return fakeImageProvider

  const conn = await getImageConnection()
  if (!conn) return null

  let apiKey: string
  try {
    apiKey = decryptKey(conn.keyCiphertext)
  } catch {
    throw new ImageError('The saved image AI key could not be read. Re-enter it in Settings.')
  }

  if (conn.provider === 'gemini') return new GeminiImageProvider(apiKey, conn.model)
  if (conn.provider === 'openai') return new OpenAiImageProvider(apiKey, conn.model)
  throw new ImageError('This image connection uses a provider that cannot generate images. Choose a Gemini or OpenAI connection in Settings.')
}
