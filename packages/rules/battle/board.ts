import type { Dir, From, Mission, Side, State, Tile, Unit, UnitSetup } from './types'
import { MARKS } from './tuning'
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
/** What falls, burns and blows up, at this mission's Mark. */
export const atPar = (s: State, n: number): number => Math.round(n * MARKS[s.mission.mark ?? 1])
export const standing = (s: State) => s.units.filter((u) => u.here && !u.kneels)
/** Everyone still on a tile. A Heroine kneels where she is. A foe who's beaten has gone, home or into light (`foes.ts`). */
export const present = (s: State) => s.units.filter((u) => u.here && (!u.kneels || sideOf(s, u.id) === 'crew'))
/** Whose side she's on now. A Collared woman is theirs until it opens, and yours after. A machine is whoever's running it. */
export function sideOf(s: State, id: string): Side {
  const setup = setupOf(s.mission, id), { held, taken } = unitOf(s, id)
  if (taken) return setup.side === 'crew' ? 'foe' : 'crew'
  return setup.collar && !held ? 'crew' : setup.side
}
/** Freed, or brought through: she moves, and does nothing else. */
export const isGuest = (s: State, id: string) => { const setup = setupOf(s.mission, id); return !!setup.ward || (!!setup.collar && !unitOf(s, id).held) }
/** The one the mission's about, when it's about somebody. */
export const goalUnit = (m: Mission): string | null => ('unit' in m.goal ? m.goal.unit : null)

/** Where a big attack would land if it went off now: down the line she faces, or on its own tiles. */
export function aimedAt(s: State, count: string): readonly Tile[] {
  const c = s.mission.counts.find((k) => k.id === count)!
  const beside = ([x, z]: Tile): Tile[] => ([[x, z], [x, z - 1], [x + 1, z], [x, z + 1], [x - 1, z]] as Tile[]).filter((t) => inside(s.mission, t))
  if (c.on === 'duel') { const them = s.duel && s.units.find((u) => u.id === s.duel!.whom); return them && them.here ? beside(at(them)) : [] }
  if (c.on === 'exit') return (s.mission.exits ?? []).filter((e) => !s.sealed.includes(e.id)).flatMap((e) => e.tiles.flatMap(beside))
  if (!c.line) return c.tiles
  const u = unitOf(s, c.unit), [dx, dz] = STEP[u.face]
  return Array.from({ length: c.line }, (_, i): Tile => [u.x + dx * (i + 1), u.z + dz * (i + 1)]).filter((t) => inside(s.mission, t))
}
/** She's winding up a shot down a line, so she isn't going anywhere. */
export const braced = (s: State, id: string) => s.counts.some((c) => { const k = s.mission.counts.find((x) => x.id === c.id)!; return k.unit === id && !!k.line })

/** The tile right behind her. */
export const behind = (u: { x: number; z: number; face: Dir }): Tile => [u.x - STEP[u.face][0], u.z - STEP[u.face][1]]

/** Tiles shut to everyone: what the board blocks, a load that's come down, and a door nobody's opened. */
export const solid = (s: State): Tile[] => [...s.mission.blocked, ...s.dropped, ...(s.mission.switches ?? []).flatMap((w) => (w.does === 'door' && !s.used.includes(w.id) ? w.tiles! : []))]
/** Tiles nobody can walk through: the shut ones, what still gives cover, and everyone on the other side. */
export function wallsFor(s: State, id: string): Set<string> {
  const side = sideOf(s, id)
  const walls = new Set(solid(s).map(([x, z]) => keyOf(x, z)))
  for (const c of s.cover) walls.add(keyOf(...c.at))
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
