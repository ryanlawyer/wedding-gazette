const randomSuffix = (): string => Math.random().toString(36).slice(2, 8).padEnd(6, '0')

export function slugify(title: string, suffix: string = randomSuffix()): string {
  const base = title
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${base || 'paper'}-${suffix}`
}
