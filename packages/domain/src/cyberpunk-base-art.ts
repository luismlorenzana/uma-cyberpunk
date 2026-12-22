/** Stable Cyberpunk slots from standard Base Art authoring. Slot 06 has no live role. */
export const CYBER_BASE_SLOTS = [
  { number: 1, id: 'spring', source: ['outdoors', 'spring'], label: 'Spring', group: 'Seasonal Outfits' },
  { number: 7, id: 'summer', source: ['summer-outdoors'], label: 'Summer', group: 'Seasonal Outfits' },
  { number: 8, id: 'fall', source: ['fall-outdoors'], label: 'Fall', group: 'Seasonal Outfits' },
  { number: 9, id: 'winter', source: ['winter-outdoors'], label: 'Winter', group: 'Seasonal Outfits' },
  { number: 4, id: 'pajamas', source: ['pajama'], label: 'Pajamas', group: 'Date Outfits' },
  { number: 10, id: 'swimsuit', source: ['swimsuit'], label: 'Swimsuit', group: 'Date Outfits' },
  { number: 11, id: 'mechanic-work', source: ['mechanic-work'], label: 'Mechanic Work', group: 'Date Outfits' },
  { number: 2, id: 'biker', source: ['biker'], label: 'Biker', group: 'Date Outfits' },
  { number: 5, id: 'body-armor', source: ['armor', 'body-armor', 'space-body-armor', 'full-combat-armor'], label: 'Body Armor', group: 'Combat' },
  { number: 12, id: 'armored-awakened', source: ['armored-awakened'], label: 'Armored Awakened', group: 'Combat' },
  { number: 3, id: 'pilot', source: ['pilot', 'pilot-suit', 'combat-station'], label: 'Pilot Suit', group: 'Other Base Art' },
] as const

export const CYBER_BASE_POINTER = 'campaign/base-art.json'
export const CYBER_BASE_BOARDS = ['uma', 'gen', 'hsr', 'wuwa', 'zzz'] as const
export const CYBER_CANON_BOARDS = ['group-1', 'group-2', 'group-3', 'group-4', 'group-5'] as const
export type CyberBaseBoard = typeof CYBER_BASE_BOARDS[number]
export type CyberCanonBoard = typeof CYBER_CANON_BOARDS[number]
const cyberBaseBoards: ReadonlySet<string> = new Set([...CYBER_BASE_BOARDS, ...CYBER_CANON_BOARDS])
export type CyberBaseSlot = typeof CYBER_BASE_SLOTS[number]['id']
export interface CyberBaseFile { path: string; sha256: string; bytes: number; width: number; height: number }
export interface CyberBaseActor {
  actorId: string
  board: CyberBaseBoard | CyberCanonBoard
  edition?: string
  ranked?: number | string
  outfits: Partial<Record<CyberBaseSlot, CyberBaseFile>>
}
export interface CyberBaseArt { schemaVersion: 1; rankerRevision: number; actors: CyberBaseActor[] }
export interface CyberBaseSelection { schemaVersion: 1; release: string; path: string; sha256: string; bytes: number }

const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const sha = /^[a-f0-9]{64}$/
const positive = (n: number) => Number.isSafeInteger(n) && n > 0
const slotIds: ReadonlySet<string> = new Set(CYBER_BASE_SLOTS.map(slot => slot.id))
export function retiredCyberBaseLook(look: string) {
  return /^(?:armor-helmet|helmeted-(?:(?:full-combat|space-body|body|combat)-)?armor)$/.test(look)
}

/** Consumer aliases are explicit. The publisher instead verifies the authored local number and source outfit pair. */
export function cyberBaseSlot(look: string): CyberBaseSlot | undefined {
  if (retiredCyberBaseLook(look)) return 'body-armor'
  if (look === 'street') return 'spring'
  if (look === 'quarters') return 'pajamas'
  return CYBER_BASE_SLOTS.find(slot => slot.id === look || (slot.source as readonly string[]).includes(look))?.id
}

export function cyberBaseActor(art: CyberBaseArt | undefined, scope: 'edition' | 'ranked', id: number | string) {
  return art?.actors.find(actor => actor[scope] === id)
}

export function parseCyberBaseSelection(value: unknown): CyberBaseSelection {
  const row = value as CyberBaseSelection | null
  if (row?.schemaVersion !== 1 || !sha.test(row.sha256) || row.release !== 'base-' + row.sha256.slice(0, 24) ||
      row.path !== 'campaign/files/pack.' + row.sha256 + '.json' || !positive(row.bytes) || row.bytes > 1024 * 1024) {
    throw new Error('Invalid Cyberpunk Base Art selection')
  }
  return row
}

export function parseCyberBaseArt(value: unknown): CyberBaseArt {
  const art = value as CyberBaseArt | null
  if (art?.schemaVersion !== 1 || !positive(art.rankerRevision) || !Array.isArray(art.actors) || !art.actors.length || art.actors.length > 300) {
    throw new Error('Invalid Cyberpunk Base Art manifest')
  }
  const actorIds = new Set<string>(), edition = new Set<string>(), ranked = new Set<string | number>()
  for (const row of art.actors) {
    if (!row || typeof row.actorId !== 'string' || !slug.test(row.actorId) || !cyberBaseBoards.has(row.board) || actorIds.has(row.actorId) ||
        row.edition !== undefined && (typeof row.edition !== 'string' || !slug.test(row.edition) || edition.has(row.edition)) ||
        row.ranked !== undefined && (typeof row.ranked === 'number' ? !positive(row.ranked) : typeof row.ranked !== 'string' || !slug.test(row.ranked)) ||
        row.ranked !== undefined && ranked.has(row.ranked) || row.edition === undefined && row.ranked === undefined ||
        !row.outfits || typeof row.outfits !== 'object' || Array.isArray(row.outfits)) {
      throw new Error('Invalid or duplicate Cyberpunk Base Art identity')
    }
    actorIds.add(row.actorId)
    if (row.edition !== undefined) edition.add(row.edition)
    if (row.ranked !== undefined) ranked.add(row.ranked)
    const pins = Object.entries(row.outfits)
    if (!pins.length || pins.some(([slot, file]) => !slotIds.has(slot) || !file || !sha.test(file.sha256) ||
        !['.png', '.webp'].some(ext => file.path === 'campaign/files/pack.' + file.sha256 + ext) ||
        !positive(file.bytes) || file.bytes > 20 * 1024 * 1024 || !positive(file.width) || !positive(file.height) ||
        file.width > 8192 || file.height > 8192)) throw new Error('Invalid Cyberpunk Base Art outfit pin')
  }
  return art
}
