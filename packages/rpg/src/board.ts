import type { Dir, From, Mission, Side, State, Tile, Unit, UnitSetup } from './types'
import { RpgError } from './types'

export const DIRS: readonly Dir[] = ['N', 'E', 'S', 'W']
export const STEP: Readonly<Record<Dir, Tile>> = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }
export const keyOf = (x: number, z: number) => `${x},${z}`
export const same = (a: Tile, b: Tile) => a[0] === b[0] && a[1] === b[1]
export const distance = (a: Tile, b: Tile) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])
export const at = (u: { x: number; z: number }): Tile => [u.x, u.z]

export const widthOf = (m: Mission) => m.heights[0]!.length
export const depthOf = (m: Mission) => m.heights.length
export const inside = (m: Mission, [x, z]: Tile) => x >= 0 && z >= 0 && x < widthOf(m) && z < depthOf(m)
export const heightAt = (m: Mission, [x, z]: Tile) => Number(m.heights[z]?.[x] ?? 0)

export function setupOf(m: Mission, id: string): UnitSetup {
  const u = m.units.find((x) => x.id === id)
  if (!u) throw new RpgError(`No unit ${id} in ${m.id}`)
  return u
}
export function unitOf(s: State, id: string): Unit {
  const u = s.units.find((x) => x.id === id)
  if (!u) throw new RpgError(`No unit ${id}`)
  return u
}
export const standing = (s: State) => s.units.filter((u) => u.here && !u.kneels)
/** Everyone still on a tile: a Heroine kneels where she is, and the Choir's own come apart into light (UC11). */
export const present = (s: State) => s.units.filter((u) => u.here && (!u.kneels || sideOf(s, u.id) === 'crew'))
/** Whose side she's on now. A Collared woman is theirs until it opens, and yours after. */
export function sideOf(s: State, id: string): Side {
  const setup = setupOf(s.mission, id)
  return setup.collar && !unitOf(s, id).held ? 'crew' : setup.side
}
/** Freed, and being walked out: she moves, and does nothing else. */
export const isGuest = (s: State, id: string) => !!setupOf(s.mission, id).collar && !unitOf(s, id).held

/** Every tile that's under water now. */
export function flooded(s: State): readonly Tile[] { return (s.mission.changes ?? []).filter((c) => s.changed.includes(c.id)).flatMap((c) => c.flood) }
export const isLive = (s: State, t: Tile) => s.live > s.time && flooded(s).some((w) => same(w, t))
/** Where a big attack would land if it went off now: down the line she faces, or on its own tiles. */
export function aimedAt(s: State, count: string): readonly Tile[] {
  const c = s.mission.counts.find((k) => k.id === count)!
  if (!c.line) return c.tiles
  const u = unitOf(s, c.unit), [dx, dz] = STEP[u.face]
  return Array.from({ length: c.line }, (_, i): Tile => [u.x + dx * (i + 1), u.z + dz * (i + 1)]).filter((t) => inside(s.mission, t))
}
/** She's winding up a shot down a line, so she isn't going anywhere. */
export const braced = (s: State, id: string) => s.counts.some((c) => { const k = s.mission.counts.find((x) => x.id === c.id)!; return k.unit === id && !!k.line })

/** The tile right behind her. */
export const behind = (u: { x: number; z: number; face: Dir }): Tile => [u.x - STEP[u.face][0], u.z - STEP[u.face][1]]

/** Tiles nobody can walk through: what the board blocks, what still gives cover, and everyone on the other side. */
export function wallsFor(s: State, id: string): Set<string> {
  const side = sideOf(s, id)
  const walls = new Set(s.mission.blocked.map(([x, z]) => keyOf(x, z)))
  for (const c of s.cover) { const [x, z] = s.mission.cover.find((k) => k.id === c.id)!.at; walls.add(keyOf(x, z)) }
  for (const [x, z] of s.dropped) walls.add(keyOf(x, z))
  for (const u of present(s)) if (sideOf(s, u.id) !== side || setupOf(s.mission, u.id).fixed) walls.add(keyOf(u.x, u.z))
  return walls
}

/** The way someone at `from` faces to look at `to`. A tie looks along the row. */
export function toward(from: Tile, to: Tile): Dir {
  const dx = to[0] - from[0], dz = to[1] - from[1]
  if (Math.abs(dx) >= Math.abs(dz) && dx !== 0) return dx > 0 ? 'E' : 'W'
  return dz > 0 ? 'S' : 'N'
}
const RIGHT: Readonly<Record<Dir, Dir>> = { N: 'E', E: 'S', S: 'W', W: 'N' }

/** Which side of a target facing `face` the attacker is on. Straight ahead is the front; a diagonal is a side. */
export function fromSide(target: { x: number; z: number; face: Dir }, attacker: Tile): From {
  const dx = attacker[0] - target.x, dz = attacker[1] - target.z
  const [fx, fz] = STEP[target.face], [rx, rz] = STEP[RIGHT[target.face]]
  const ahead = dx * fx + dz * fz, right = dx * rx + dz * rz
  if (Math.abs(ahead) > Math.abs(right)) return ahead > 0 ? 'front' : 'back'
  return right > 0 ? 'right' : 'left'
}
