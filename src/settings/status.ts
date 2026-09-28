import { getWritingConnection } from './settingsRepo'

/** Whether the writing assistant can run: the fake switch, a writing connection, or the env key. */
export async function isWritingConfigured(): Promise<boolean> {
  if (process.env.AI_PROVIDER === 'fake') return true
  if (await getWritingConnection()) return true
  return Boolean(process.env.ANTHROPIC_API_KEY)
}
