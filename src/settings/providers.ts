/** Provider metadata. Base URLs are fixed constants — user-supplied URLs are never fetched (ruling D-W1-1 §4). */

export const PROVIDERS = ['anthropic', 'gemini', 'openai', 'openrouter'] as const
export type Provider = (typeof PROVIDERS)[number]

export const CAPABILITIES = ['text', 'image', 'vision'] as const
export type Capability = (typeof CAPABILITIES)[number]

export type Purpose = 'writing' | 'image' | 'vision'

/** The one capability each purpose needs from a connection. */
export const PURPOSE_CAPABILITY: Record<Purpose, Capability> = {
  writing: 'text',
  image: 'image',
  vision: 'vision',
}

/** Purposes each provider offers (ruling D-W1-1 §5). */
export const PROVIDER_CAPABILITIES: Record<Provider, Capability[]> = {
  anthropic: ['text', 'vision'],
  gemini: ['text', 'image', 'vision'],
  openai: ['text', 'image', 'vision'],
  openrouter: ['text'],
}

export const PROVIDER_LABELS: Record<Provider, string> = {
  anthropic: 'Claude (Anthropic)',
  gemini: 'Gemini (Google)',
  openai: 'OpenAI',
  openrouter: 'OpenRouter',
}

export const CAPABILITY_LABELS: Record<Capability, string> = {
  text: 'Writing',
  image: 'Images',
  vision: 'Vision',
}

/** Fixed provider base URLs. */
export const PROVIDER_BASE_URL: Record<Provider, string> = {
  anthropic: 'https://api.anthropic.com',
  gemini: 'https://generativelanguage.googleapis.com',
  openai: 'https://api.openai.com',
  openrouter: 'https://openrouter.ai/api/v1',
}

/** A plain, user-facing failure from a provider call (auth rejected, network, bad response). */
export class ProviderError extends Error {}

export function isProvider(value: string): value is Provider {
  return (PROVIDERS as readonly string[]).includes(value)
}

export function isCapability(value: string): value is Capability {
  return (CAPABILITIES as readonly string[]).includes(value)
}

export function providerOffers(provider: Provider, capability: Capability): boolean {
  return PROVIDER_CAPABILITIES[provider].includes(capability)
}
