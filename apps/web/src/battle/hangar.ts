// What's in the Hangar, and who's wearing it. There's one of each part for everyone who has it, so giving somebody a part
// that's on somebody else is a swap: she gets yours. Pure, so the screen only draws it.
import { ARM_WEIGHT, BACKS, CORES, LEGS, unfit, type ArmId, type BackId, type CoreId, type Grown, type Kit, type LegsId, type Mission, type Rig } from '@cyber/rules/battle'

export type Slot = 'core' | 'right' | 'left' | 'legs' | 'back'
export type Rigs = Readonly<Record<string, Rig>>
/** What each of them has grown into, by seat: the Hangar weighs her rig against her own carry, as the fight does. */
export type Growns = Readonly<Record<string, Grown>>
export const SLOTS: readonly Slot[] = ['right', 'left', 'core', 'legs', 'back']
type PartId = ArmId | CoreId | LegsId | BackId
const kindOf = (slot: Slot) => (slot === 'left' || slot === 'right' ? 'arm' : slot)

/** What's on the shelves besides what the five came in, before anything's brought home. */
const SPARES: readonly string[] = ['arm/rifle', 'arm/machine-gun', 'arm/blade', 'arm/shield', 'core/light', 'core/light', 'core/plated', 'core/plated', 'core/reactor', 'legs/anchors', 'legs/hovers', 'legs/walkers', 'back/deck']

/** The rigs a mission's crew come in. */
export const rigsOf = (m: Mission): Rigs => Object.fromEntries(m.units.flatMap((u) => (u.rig ? [[u.id, u.rig]] : [])))
const pieces = (r: Rig): string[] => [`core/${r.core}`, `legs/${r.legs}`, `back/${r.back}`, ...[r.left, r.right].flatMap((a) => (a ? [`arm/${a}`] : []))]
/** Every part there is, by how many: theirs, the spares, and what's been kept from the fights before. Each of the crew level's shelf steps
 * (definition section 10, `crewHas`) puts one more of every kind of spare on the shelf, so a step is felt in every slot. */
export function stockOf(m: Mission, kept: readonly string[], shelf = 0): ReadonlyMap<string, number> {
  const all = new Map<string, number>(), more = Array.from({ length: shelf }, () => [...new Set(SPARES)]).flat()
  for (const id of [...Object.values(rigsOf(m)).flatMap(pieces), ...SPARES, ...more, ...kept]) if (weightOf(id) !== null) all.set(id, (all.get(id) ?? 0) + 1)
  return all
}
/** What a part weighs, or null for something nobody can wear: a Lieutenant's cannon, for now. */
function weightOf(id: string): number | null {
  const [kind, part] = id.split('/') as [string, string]
  return (kind === 'arm' ? ARM_WEIGHT[part as ArmId] : kind === 'core' ? CORES[part as CoreId]?.weight : kind === 'legs' ? LEGS[part as LegsId]?.weight : BACKS[part as BackId]?.weight) ?? null
}

export interface Choice { part: PartId | null; weight: number; on: boolean; free: number; /** Who'd have to give it up. */ from: string | null; /** Why it can't be done, or null. */ no: string | null }
/** What she could have in that slot, and what it would take. */
export function choices(stock: ReadonlyMap<string, number>, rigs: Rigs, id: string, slot: Slot, growns: Growns = {}): Choice[] {
  const kind = kindOf(slot), mine = rigs[id]!
  const out = [...stock].filter(([k]) => k.startsWith(`${kind}/`)).map(([key, n]): Choice => {
    const part = key.split('/')[1] as PartId, on = mine[slot] === part
    const wearing = Object.entries(rigs).flatMap(([who, r]) => pieces(r).filter((p) => p === key).map(() => who)), free = n - wearing.length
    const from = on || free > 0 ? null : wearing.find((w) => w !== id) ?? null, next = fit(stock, rigs, id, slot, part, growns)
    return { part, weight: weightOf(key)!, on, free, from, no: typeof next === 'string' ? next : null }
  }).sort((a, b) => a.weight - b.weight)
  if (kind !== 'arm') return out
  const bare = fit(stock, rigs, id, slot, null, growns)
  return [{ part: null, weight: 0, on: mine[slot] === null, free: 1, from: null, no: typeof bare === 'string' ? bare : null }, ...out]
}
/** Everyone's rigs once she's wearing it, or why not. With none on the shelf, whoever has it gets hers. */
export function fit(stock: ReadonlyMap<string, number>, rigs: Rigs, id: string, slot: Slot, part: PartId | null, growns: Growns = {}): Rigs | string {
  const mine = rigs[id]!, was = mine[slot], next: Record<string, Rig> = { ...rigs, [id]: { ...mine, [slot]: part } as Rig }
  if (was === part) return rigs
  const why = unfit(next[id]!, growns[id])
  if (why) return why
  const key = part && `${kindOf(slot)}/${part}`
  if (key && Object.values(next).flatMap(pieces).filter((p) => p === key).length > (stock.get(key) ?? 0)) {
    const other = Object.keys(rigs).find((w) => w !== id && pieces(rigs[w]!).includes(key))
    // The only one is on her own other arm.
    if (!other) return 'She’s already wearing the only one.'
    const hers = next[other]!, at = (kindOf(slot) === 'arm' ? (hers.right === part ? 'right' : 'left') : slot) as Slot
    next[other] = { ...hers, [at]: was } as Rig
    if (unfit(next[other]!, growns[other])) return 'The swap wouldn’t work for the other one.'
  }
  return next
}
/** Where the Hangar starts: each of them in the rig she last went out in, as far as the shelf has it and she can carry it, part by part,
 * and otherwise as she came (docs/rpg/definition.md §3). `saved` is each one's rig, by seat. */
export function rigsFrom(m: Mission, stock: ReadonlyMap<string, number>, saved: Readonly<Record<string, Rig | undefined>>, growns: Growns = {}): Rigs {
  let rigs: Rigs = rigsOf(m)
  // Twice round, so a part that only fits once another's off goes on the second time.
  for (let pass = 0; pass < 2; pass += 1) for (const [id, rig] of Object.entries(saved)) {
    if (!rig || !rigs[id]) continue
    for (const slot of ['left', 'right', 'back', 'legs', 'core'] as const) {
      const part = rig[slot] ?? null
      if (part === null && slot !== 'left' && slot !== 'right') continue
      const next = fit(stock, rigs, id, slot, part, growns)
      if (typeof next !== 'string') rigs = next
    }
  }
  return rigs
}
/** What changed from how they came, which is all a saved fight needs to keep. */
export function kitOf(m: Mission, rigs: Rigs): Kit {
  const came = rigsOf(m)
  return Object.fromEntries(Object.entries(rigs).filter(([id, r]) => JSON.stringify(came[id]) !== JSON.stringify(r)))
}
