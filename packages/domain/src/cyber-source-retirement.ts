/** Standard Cyberpunk paths withdrawn by the scoped Platform publisher. */
export const CYBER_SOURCE_RETIREMENT = 'campaign/source-retirement.json'
export const CYBER_SOURCE_LOOKS = 'art/universes/cyberpunk/'
export const CYBER_SOURCE_ENEMIES = 'enemy-art/cyberpunk/'

const sourceKey = /^(?:(?:art\/universes\/cyberpunk\/(?:images|portraits\/(?:bases|faces))|enemy-art\/cyberpunk\/images)|character-art\/uma-cyberpunk\/(?:uma|gen|hsr|wuwa|zzz|human|elf|devil|angel)\/(?:base-art|expressions|splash-art)\/images)\/[a-z0-9-]+\.([a-f0-9]{16})\.(?:png|webp)$/
interface SourcePin { path: string; sha256: string; bytes: number }
export interface CyberSourceRetirement { schemaVersion: 1; sources: SourcePin[] }

export function parseCyberSourceRetirement(value: unknown) {
  const scope = value as CyberSourceRetirement | null
  if (scope?.schemaVersion !== 1 || !Array.isArray(scope.sources) || scope.sources.length > 8192) {
    throw new Error('Invalid Cyberpunk source retirement')
  }
  const sources = new Map<string, SourcePin>()
  for (const pin of scope.sources) {
    const short = pin && typeof pin.path === 'string' ? sourceKey.exec(pin.path)?.[1] : undefined
    if (!short || typeof pin.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(pin.sha256) || !pin.sha256.startsWith(short) ||
        !Number.isSafeInteger(pin.bytes) || pin.bytes < 1 || pin.bytes > 20 * 1024 * 1024 || sources.has(pin.path)) {
      throw new Error('Invalid or duplicate retired Cyberpunk source pin')
    }
    sources.set(pin.path, pin)
  }
  return sources
}

type Row = Record<string, unknown>
export function omitRetiredCyberSourceRows(index: Row, prefix: string, sources: ReadonlyMap<string, SourcePin>): Row {
  const retired = (row: Row) => {
    const pin = typeof row.path === 'string' ? sources.get(prefix + row.path) : undefined
    return pin && row.sha256 === pin.sha256 && row.bytes === pin.bytes
  }
  const removed = new Set<unknown>()
  const next = { ...index }
  for (const key of ['looks', 'bases', 'faces'] as const) {
    const rows = index[key]
    if (!Array.isArray(rows)) continue
    next[key] = rows.filter((row: Row) => {
      if (!retired(row)) return true
      if (key !== 'looks') removed.add(row.id)
      return false
    })
  }
  if (Array.isArray(index.states)) {
    next.states = index.states.filter((row: Row) => !removed.has(row.base) && !removed.has(row.face))
  }
  return next
}
