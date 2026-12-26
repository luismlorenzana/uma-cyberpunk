// The ground in a fight (docs/rpg/definition.md §4, "Ground that changes"): what lies on the board now, where it's live, and what
// spills when something breaks. `ground.ts` says how it spreads, and `strike.ts` what it does to whoever's on it.
import { distance, inside, keyOf, solid } from './board'
import { cleared, lay, liveGround, type Floor, type Ground, type GroundKind } from './ground'
import { crosses } from './reach'
import type { Cue, Mission, State, Tile } from './types'

const tileOf = (key: string): Tile => { const [x, z] = key.split(',').map(Number); return [x!, z!] }
/** The cables carrying current now: any that were cut from the start, and one somebody's thrown. */
const cablesOf = (s: State): Tile[] => [...(s.mission.floor?.cables ?? []), ...(s.live > s.time ? (s.mission.switches ?? []).flatMap((w) => (w.does === 'live' && s.used.includes(w.id) ? [w.at] : [])) : [])]
export function floorOf(s: State): Floor {
  const shut = new Set(solid(s).map((t) => keyOf(...t))), grates = new Set((s.mission.floor?.grating ?? []).map((t) => keyOf(...t)))
  return { open: (t) => inside(s.mission, t) && !shut.has(keyOf(...t)), grating: (t) => grates.has(keyOf(...t)), cables: cablesOf(s) }
}

export const groundAt = (s: State, t: Tile): GroundKind | null => s.ground[keyOf(...t)]?.kind ?? null
// A `Ground` is never changed, only replaced, so what's worked out from one is kept with it. The AI asks for both all the time.
const kinds = new WeakMap<Ground, Partial<Record<GroundKind, readonly Tile[]>>>(), currents = new WeakMap<Ground, { key: string; tiles: ReadonlySet<string> }>()
function lying(g: Ground, kind: GroundKind): readonly Tile[] {
  const known = kinds.get(g) ?? {}
  kinds.set(g, known)
  return known[kind] ??= Object.entries(g).filter(([, p]) => p.kind === kind).map(([k]) => tileOf(k))
}
/** Every tile that's under water now. */
export const flooded = (s: State): readonly Tile[] => lying(s.ground, 'water')
const NOWHERE: ReadonlySet<string> = new Set()
/** Every tile that's live now, by `keyOf`. */
export function liveTiles(s: State): ReadonlySet<string> {
  const cables = cablesOf(s)
  if (!cables.length) return NOWHERE
  const key = `${cables.join(' ')}/${s.dropped.length}/${s.used.length}`, known = currents.get(s.ground)
  if (known?.key === key) return known.tiles
  const tiles = new Set(liveGround(s.ground, floorOf(s)).map((t) => keyOf(...t)))
  currents.set(s.ground, { key, tiles })
  return tiles
}
export const isLive = (s: State, t: Tile): boolean => liveTiles(s).has(keyOf(...t))
/** Whether a shot has to go through smoke. Whoever's in it is hidden by it as well. Close work isn't. */
export const smokeBetween = (s: State, from: Tile, to: Tile): boolean => distance(from, to) > 1 && lying(s.ground, 'smoke').some((t) => (t[0] === to[0] && t[1] === to[1]) || crosses(t, from, to))

function change(s: State, next: Ground, cues: Cue[]) {
  const was = s.ground, tiles = [...new Set([...Object.keys(was), ...Object.keys(next)])].filter((k) => was[k]?.kind !== next[k]?.kind).map((k) => ({ at: tileOf(k), kind: next[k]?.kind ?? null }))
  s.ground = next
  if (tiles.length) cues.push({ kind: 'ground', tiles })
}
/** Puts something on those tiles, with all it sets off. With no tiles, it's whatever's just gone live meeting any oil. */
export const pour = (s: State, tiles: readonly Tile[], kind: GroundKind, cues: Cue[]): void => change(s, lay(s.ground, floorOf(s), tiles, kind, s.time), cues)
/** Fire burns out and smoke clears as the clock moves on. */
export function age(s: State, cues: Cue[]): void {
  if (Object.values(s.ground).some((p) => p.until !== undefined && p.until <= s.time)) change(s, cleared(s.ground, s.time), cues)
}
/** What a mission starts with on the floor. */
export function laid(m: Mission, s: State): void {
  for (const kind of ['water', 'oil', 'smoke', 'fire'] as const) if (m.floor?.lies?.[kind]) s.ground = lay(s.ground, floorOf(s), m.floor.lies[kind], kind, 0)
}

/** That tile and the four beside it. */
export const around = (s: State, [x, z]: Tile): Tile[] => ([[x, z], [x, z - 1], [x + 1, z], [x, z + 1], [x - 1, z]] as Tile[]).filter((t) => inside(s.mission, t))
/** A thing on the board takes that much. When it goes, whatever it held runs out. */
export function crack(s: State, id: string, amount: number, cues: Cue[]): void {
  const c = s.cover.find((k) => k.id === id)!
  c.hp -= amount
  if (c.hp > 0) return
  s.cover = s.cover.filter((k) => k !== c)
  cues.push({ kind: 'cover-gone', cover: c.id })
  if (c.holds) pour(s, around(s, c.at), c.holds, cues)
}
/** A lift goes to another level, with everything on it. */
export const lifted = (m: Mission, tiles: readonly Tile[], to: number): Mission => {
  const up = new Set(tiles.map((t) => keyOf(...t)))
  return { ...m, heights: m.heights.map((row, z) => [...row].map((h, x) => (up.has(keyOf(x, z)) ? String(to) : h)).join('')) }
}
