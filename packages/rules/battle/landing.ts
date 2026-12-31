// Where the five come down (docs/rpg/definition.md §3, "Landing", and docs/operations.md, "Before and after"): every board has two
// landings, each a set of marked tiles you see on the whole board before the fight, and each of the five is dropped on one of them. A
// landing starts with one tile a seat; the crew's level adds one at each of its eight landing steps (§10), and the Flight deck two more.
import { distance, inside, keyOf, same } from './board'
import { crewHas } from './growth'
import { RpgError, type Mission, type Tile, type UnitSetup } from './types'

/** A landing: where each of the five comes down when nobody's moved, by seat. */
export type Drop = Readonly<Record<string, Tile>>
/** What the Flight deck adds to each landing: two, so a seat can go on either flank. */
export const FLIGHT_DECK_TILES = 2
/** No marked tile is this close to one of theirs at the start. */
const CLEAR_OF_THEM = 2

/** Her party's five: the seats that come down. */
export const landersOf = (m: Mission): UnitSetup[] => m.units.filter((u) => u.side === 'crew' && !u.fixed && !u.local && !u.ward)
/** The marked tiles a landing has beyond its five: one for each landing step of the crew's level, and the Flight deck's two. */
export const extraTiles = (level: number, flightDeck = false): number => crewHas(level).landing + (flightDeck ? FLIGHT_DECK_TILES : 0)

/** A tile somebody can be dropped on: on the board, open, nobody there at the start, nothing lying on it, and clear of them. */
function open(m: Mission): (t: Tile) => boolean {
  const taken = new Set([...m.blocked, ...m.cover.map((c) => c.at), ...m.units.filter((u) => !u.arrives).map((u) => u.at), ...(m.switches ?? []).flatMap((w) => [w.at, ...(w.tiles ?? [])]),
    ...(m.floor?.cables ?? []), ...Object.values(m.floor?.lies ?? {}).flat()].map(([x, z]) => keyOf(x, z)))
  const them = m.units.filter((u) => u.side === 'foe' && !u.arrives).map((u) => u.at)
  return (t) => inside(m, t) && !taken.has(keyOf(...t)) && them.every((f) => distance(f, t) > CLEAR_OF_THEM)
}
/** Every open tile, nearest these first: by distance, then from the back row, then from the left. */
function nearest(m: Mission, to: readonly Tile[], ok: (t: Tile) => boolean): Tile[] {
  const all: Tile[] = []
  for (let z = 0; z < m.heights.length; z += 1) for (let x = 0; x < m.heights[0]!.length; x += 1) if (ok([x, z])) all.push([x, z])
  const far = (t: Tile) => Math.min(...to.map((s) => distance(s, t)))
  return all.sort((a, b) => far(a) - far(b) || a[1] - b[1] || a[0] - b[0])
}

/**
 * The board's two landings. The first is where the board starts them; the second is its own other landing where it has one, and
 * otherwise the first turned over to the other flank: across the middle that doesn't run between them and their foes, each seat on the
 * open tile nearest her mirrored one.
 */
export function landingsFor(m: Mission): [Drop, Drop] {
  const seats = landersOf(m), first: Drop = Object.fromEntries(seats.map((u) => [u.id, u.at]))
  const own = m.landings?.[0]
  if (own) return [first, own]
  const mean = (ts: readonly Tile[], i: 0 | 1) => ts.reduce((n, t) => n + t[i], 0) / Math.max(1, ts.length)
  const foes = m.units.filter((u) => u.side === 'foe' && !u.arrives).map((u) => u.at), ours = seats.map((u) => u.at)
  // They face each other across x: turn the landing over top to bottom; across z, left to right.
  const across = Math.abs(mean(ours, 0) - mean(foes, 0)) >= Math.abs(mean(ours, 1) - mean(foes, 1))
  const w = m.heights[0]!.length, d = m.heights.length, flip = ([x, z]: Tile): Tile => (across ? [x, d - 1 - z] : [w - 1 - x, z])
  const free = open(m), used: Tile[] = [], second: Record<string, Tile> = {}
  for (const u of seats) {
    const at = nearest(m, [flip(u.at)], (t) => free(t) && !used.some((s) => same(s, t)))[0] ?? u.at
    used.push(at)
    second[u.id] = at
  }
  return [first, second]
}

/** A landing's marked tiles: one a seat where it starts them, then the open tiles nearest those, `extra` of them. */
export function markedTiles(m: Mission, landing = 0, extra = 0): Tile[] {
  const way = landingsFor(m)[landing]
  if (!way) throw new RpgError('There’s nowhere else to come down.')
  const base = Object.values(way), free = open(m)
  const more = extra > 0 ? nearest(m, base, (t) => free(t) && !base.some((b) => same(b, t))).slice(0, extra) : []
  return [...base, ...more]
}

/** The five where they're dropped: each on a marked tile of the landing, never two on one. Whoever isn't moved comes down where the
 * landing starts her. */
export function dropped(m: Mission, landing = 0, drop: Drop = {}, extra = 0): Drop {
  const way = landingsFor(m)[landing]
  if (!way) throw new RpgError('There’s nowhere else to come down.')
  const marked = markedTiles(m, landing, extra), placed: Record<string, Tile> = { ...way }
  for (const [seat, t] of Object.entries(drop)) {
    if (!(seat in way)) throw new RpgError(`${seat} isn’t one of the five.`)
    if (!marked.some((k) => same(k, t))) throw new RpgError('She can only come down on a marked tile.')
    placed[seat] = t
  }
  const tiles = Object.values(placed)
  if (new Set(tiles.map(([x, z]) => keyOf(x, z))).size < tiles.length) throw new RpgError('Two of them can’t come down on one tile.')
  return placed
}
