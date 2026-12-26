// Ground that changes (docs/rpg/definition.md §4): oil, fire, water and smoke lie on tiles, and current runs through the wet
// ones. Everything spreads at once, so a forecast can paint the whole chain. `terrain.ts` lays it on a fight's board.
import { DIRS, keyOf, STEP } from './board'
import { FIRE_FOR, ICE_FOR, SMOKE_FOR } from './tuning'
import type { Tile } from './types'

export type GroundKind = 'oil' | 'fire' | 'water' | 'smoke' | 'ice'
export interface Patch { kind: GroundKind; /** When it's gone. Left out: it stays until something changes it. */ until?: number }
/** One thing a tile at most, by `keyOf`. */
export type Ground = Readonly<Record<string, Patch>>
export interface Floor {
  /** Somewhere it can lie: on the board, and not a wall. */
  open(t: Tile): boolean
  /** Metal floor, which carries current like water. */
  grating(t: Tile): boolean
  /** Cut cables, where current comes from. */
  cables: readonly Tile[]
}

const beside = ([x, z]: Tile): Tile[] => DIRS.map((d): Tile => [x + STEP[d][0], z + STEP[d][1]])
const tileOf = (key: string): Tile => { const [x, z] = key.split(',').map(Number); return [x!, z!] }
/** Those tiles, and every one joined to them that `takes` it. */
function spread(from: readonly Tile[], takes: (t: Tile) => boolean): Tile[] {
  const seen = new Set(from.map((t) => keyOf(...t))), out = [...from]
  for (const t of out) for (const n of beside(t)) if (!seen.has(keyOf(...n)) && takes(n)) { seen.add(keyOf(...n)); out.push(n) }
  return out
}

/** Every tile that's live now: the cables, and all the water and grating they touch. */
export function liveGround(g: Ground, floor: Floor): Tile[] {
  return spread(floor.cables, (t) => floor.open(t) && (g[keyOf(...t)]?.kind === 'water' || floor.grating(t)))
}

/** Puts something on those tiles, with all it sets off. Fire takes a whole slick at once, won't take water, and melts
 * ice into it. Water puts
 * fire out, and a drowned fire smokes. Current that meets oil lights it. */
export function lay(g: Ground, floor: Floor, tiles: readonly Tile[], kind: GroundKind, now: number): Ground {
  const next: Record<string, Patch> = { ...g }, lasts = { fire: now + FIRE_FOR, smoke: now + SMOKE_FOR, ice: now + ICE_FOR }
  const at = (t: Tile) => next[keyOf(...t)]?.kind
  const put = (t: Tile, k: GroundKind) => { next[keyOf(...t)] = k === 'fire' || k === 'smoke' || k === 'ice' ? { kind: k, until: lasts[k] } : { kind: k } }
  for (const t of tiles) {
    if (!floor.open(t)) continue
    if (kind === 'fire') {
      if (at(t) === 'water') continue
      if (at(t) === 'ice') { put(t, 'water'); continue }
      for (const s of at(t) === 'oil' ? spread([t], (n) => at(n) === 'oil') : [t]) put(s, 'fire')
    } else if (kind === 'water') put(t, at(t) === 'fire' ? 'smoke' : 'water')
    else if (kind !== 'oil' || at(t) !== 'fire') put(t, kind)
  }
  if (kind !== 'oil' && kind !== 'water') return next
  const live = new Set(liveGround(next, floor).map((t) => keyOf(...t)))
  const lit = Object.keys(next).map(tileOf).find((t) => at(t) === 'oil' && [t, ...beside(t)].some((n) => live.has(keyOf(...n))))
  // One slick at a time: lighting it leaves less oil, so this ends.
  return lit ? lay(lay(next, floor, [lit], 'fire', now), floor, [], kind, now) : next
}

/** What's left once the clock reaches `now`: fire burns out and smoke clears. */
export const cleared = (g: Ground, now: number): Ground => Object.fromEntries(Object.entries(g).filter(([, p]) => p.until === undefined || p.until > now))
