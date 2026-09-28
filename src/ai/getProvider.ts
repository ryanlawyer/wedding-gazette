import { ClaudeProvider } from './claudeProvider'
import { fakeProvider } from './fakeProvider'
import type { WritingProvider } from './provider'

let claude: ClaudeProvider | null = null

/** Fake when AI_PROVIDER=fake; Claude when ANTHROPIC_API_KEY is set; otherwise null (AI off). */
export function getProvider(): WritingProvider | null {
  if (process.env.AI_PROVIDER === 'fake') return fakeProvider
  if (!process.env.ANTHROPIC_API_KEY) return null
  claude ??= new ClaudeProvider()
  return claude
}
