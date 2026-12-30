// A story board's twist (docs/rpg/definition.md §6, "Twists"): all forty parties fight the first act's boards, and the third act's
// pairs share theirs, so each party meets a board its own way. By the system it's fought in, something of that place's lies on the
// floor between the two sides; and the second party of a sister pair meets the arrivals from the other side (or, on a board with no
// other side for them, sooner). A wave is ten parties, one sister pair from every system (the canon's `games/cyberpunk/index.md`, "Four
// waves"), so no two parties of a wave meet a board the same way. The twist is in the fight's terms, so a replay is exact.
import { heightAt, inside, keyOf } from './board'
import type { GroundKind } from './ground'
import type { Mission, Tile } from './types'

export interface BoardTwist {
  /** The system it's fought in. */
  system: string
  /** The second party of its sister pair: the arrivals come in from the other side. */
  second?: true
  /** Which of the four waves its party is in (docs/rpg/definition.md §6, "Each wave"): the first when it's left out. */
  wave?: 1 | 2 | 3 | 4
}
/** What lies between the two sides where each system's fought: water, fire, smoke or oil. Water matters where the board has current or
 * fire on it; live from the start, or with a junction to throw, it swung boards out of their band. The first release's system's boards
 * are as they were built. */
export const TWIST_GROUND: Readonly<Record<string, Extract<GroundKind, 'water' | 'oil' | 'smoke' | 'fire'> | null>> = {
  arclight: null, nacre: 'water', cindervale: 'fire', 'far-meridian': 'smoke', virelai: 'oil',
}
/** How many tiles of it. */
export const TWIST_PATCH = 3
/** On a board where nobody can come in from the other side, the second party's arrivals come this much sooner: half a round. */
export const TWIST_SOONER = 50
/** The second and fourth waves meet the arrivals half a round sooner: a whole round took the dry lock out of its band (17 in 40). */
export const WAVE_SOONER = 50
/** The wave a party's in, by its number: ten parties a wave (the canon's `games/cyberpunk/index.md`, "The parties"). */
export const waveOf = (party: number): 1 | 2 | 3 | 4 => Math.min(4, Math.max(1, Math.ceil(party / 10))) as 1 | 2 | 3 | 4

/** Every tile the board already has a use for, where nothing new may lie or stand. */
function spoken(m: Mission): Set<string> {
  const goal = m.goal, tiles: Tile[] = [
    ...m.blocked, ...m.cover.map((c) => c.at), ...m.units.map((u) => u.at), ...(m.prizes ?? []).map((p) => p.at), ...(m.switches ?? []).flatMap((s) => [s.at, ...(s.tiles ?? [])]),
    ...(m.exits ?? []).flatMap((e) => e.tiles), ...(m.landings ?? []).flatMap((l) => Object.values(l)), ...(m.landing ?? []),
    ...('tiles' in goal ? goal.tiles : []), ...('exit' in goal ? goal.exit : []),
    ...Object.values(m.floor?.lies ?? {}).flat(), ...(m.floor?.grating ?? []), ...(m.floor?.cables ?? []),
  ]
  return new Set(tiles.map(([x, z]) => keyOf(x, z)))
}
/** Whoever stands within a step of a tile, of either side, at the start. */
const near = (m: Mission, [x, z]: Tile) => m.units.some((u) => !u.arrives && Math.abs(u.at[0] - x) <= 1 && Math.abs(u.at[1] - z) <= 1)

/** The patch: ground-level tiles nobody's using, nobody starts beside, nearest the middle of the two sides. Fire stays two tiles
 * from anything holding oil, so it's a place to keep out of and never a fuse to the board. */
export function patchOf(m: Mission, ground: GroundKind = 'water', n = TWIST_PATCH): Tile[] {
  const oily = (t: Tile) => ground === 'fire' && [...m.cover.filter((c) => c.holds === 'oil').map((c) => c.at), ...(m.floor?.lies?.oil ?? [])].some((o) => Math.abs(o[0] - t[0]) <= 2 && Math.abs(o[1] - t[1]) <= 2)
  const used = spoken(m), mean = (side: 'crew' | 'foe') => { const at = m.units.filter((u) => u.side === side && !u.arrives && !u.fixed).map((u) => u.at); return at.length ? [at.reduce((a, t) => a + t[0], 0) / at.length, at.reduce((a, t) => a + t[1], 0) / at.length] : [0, 0] }
  const [cx, cz] = mean('crew'), [fx, fz] = mean('foe'), mid = [(cx! + fx!) / 2, (cz! + fz!) / 2] as const
  const all: Tile[] = m.heights.flatMap((row, z) => [...row].map((_, x): Tile => [x, z]))
  return all.filter((t) => inside(m, t) && heightAt(m, t) === 0 && !used.has(keyOf(t[0], t[1])) && !near(m, t) && !oily(t))
    .sort((a, b) => Math.hypot(a[0] - mid[0], a[1] - mid[1]) - Math.hypot(b[0] - mid[0], b[1] - mid[1]) || a[1] - b[1] || a[0] - b[0])
    .slice(0, n)
}

/** The board as this party meets it. */
export function twistOn(m: Mission, t: BoardTwist | undefined): Mission {
  if (!t) return m
  const ground = TWIST_GROUND[t.system] ?? null, patch = ground ? patchOf(m, ground) : [], wave = t.wave ?? 1
  // The third and fourth waves meet the system's trouble twice over, the next three tiles nearest the middle as well; where it has none,
  // they meet the second wave's addition.
  const both = wave >= 3 && !!ground, sooner = wave === 2 || wave === 4 || (wave === 3 && !ground)
  const lies = both ? patchOf(m, ground!, TWIST_PATCH * 2) : patch
  const units = (t.second ? mirrored(m) : m.units).map((u) => (sooner && u.arrives ? { ...u, first: Math.max(0, u.first - WAVE_SOONER) } : u))
  return {
    ...m,
    ...(lies.length && { floor: { ...m.floor, lies: { ...m.floor?.lies, [ground!]: [...(m.floor?.lies?.[ground!] ?? []), ...lies] } } }),
    ...((t.second || sooner) && { units }),
  }
}
/** The arrivals from the other side: each comes in on the same row, mirrored, all of them at once, so where they came in pairs, the one
 * who came first now comes from the other side. Wherever that tile's lower or higher, or taken by anything but another arrival, she
 * comes in where she always did, and so does anybody who'd then share a tile with her. */
function mirrored(m: Mission): Mission['units'] {
  const width = m.heights[0]!.length, coming = m.units.filter((u) => u.arrives)
  const used = new Set([...spoken(m)].filter((k) => !coming.some((u) => keyOf(u.at[0], u.at[1]) === k)))
  const at = new Map(coming.map((u) => {
    const there: Tile = [width - 1 - u.at[0], u.at[1]]
    return [u.id, inside(m, there) && heightAt(m, there) === heightAt(m, u.at) && !used.has(keyOf(there[0], there[1])) ? there : u.at] as const
  }))
  for (let changed = true; changed;) {
    changed = false
    for (const u of coming) {
      const mine = at.get(u.id)!
      if (mine === u.at || !coming.some((o) => o.id !== u.id && keyOf(...at.get(o.id)!) === keyOf(...mine))) continue
      at.set(u.id, u.at); changed = true
    }
  }
  // Nowhere for any of them to come from but where they always did, and they come sooner instead.
  if ([...at.entries()].every(([id, to]) => to === coming.find((u) => u.id === id)!.at)) return m.units.map((u) => (u.arrives ? { ...u, first: Math.max(0, u.first - TWIST_SOONER) } : u))
  return m.units.map((u) => { const to = at.get(u.id); return !to || to === u.at ? u : { ...u, at: to, face: u.face === 'E' ? 'W' : u.face === 'W' ? 'E' : u.face } })
}

/** Whether a chapter's fight is fought by more than one party: a party's or a pair's. Those are the boards a twist is for. */
export const twistable = (address: string): boolean => /^(?:party|pair)\/\d+\/[a-z0-9-]+\/(?:road|objective)$/.test(address)
