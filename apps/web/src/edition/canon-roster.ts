export interface CanonIdentity {
  id: string
  displayName: string
  keywords: readonly string[]
}

export const CANON_ROSTER_PACK = 'canon-roster-v2.json'

const soulId = /^soul-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}

export function readEditionRoster(value: unknown, world: string, release: string) {
  const pack = record(value)
  const edition = record(record(pack.editions)[world])
  if (pack.schemaVersion !== 1 || edition.release !== release || !Array.isArray(pack.souls)) return
  const souls = new Map<string, CanonIdentity>()
  for (const item of pack.souls) {
    const { id, displayName, keywords } = record(item)
    if (typeof id !== 'string' || !soulId.test(id) || souls.has(id) || typeof displayName !== 'string' ||
        !Array.isArray(keywords) || keywords.some(word => typeof word !== 'string')) return
    souls.set(id, { id, displayName, keywords })
  }
  const locate = (slots: unknown, length: number) => {
    if (!Array.isArray(slots) || slots.length !== length) return
    const seen = new Set<string>()
    const matches = slots.map(slot => {
      const soul = typeof slot === 'string' ? souls.get(slot) : undefined
      if (soul) seen.add(soul.id)
      return soul
    })
    if (seen.size !== slots.filter(slot => slot !== null).length) return
    return matches
  }
  return { edition, locate }
}
