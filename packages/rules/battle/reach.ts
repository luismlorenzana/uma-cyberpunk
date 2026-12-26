import { does, strideOf } from './sheet'
import { has } from './skills'
import { ARMS, DARK_REACH, FAST_MOVE, LAME_MOVE, LONG_FROM, LUNGE, MARKS } from './tuning'
import { at, braced, depthOf, DIRS, distance, heightAt, inside, keyOf, present, same, setupOf, sideOf, STEP, toward, unitOf, wallsFor, widthOf } from './board'
import type { ArmSide, Dir, State, Tile, Weapon } from './types'

export interface Step { to: Tile; path: readonly Tile[] }

/** Everywhere she can end her move, with the way there. Her own tile comes first. `most` is for a move that isn't a whole one. */
export function reachable(s: State, id: string, most = Infinity): Step[] {
  const u = unitOf(s, id), setup = setupOf(s.mission, id)
  const start: Step = { to: at(u), path: [at(u)] }
  if (setup.fixed || u.pinned || braced(s, id)) return [start]
  if (u.held) return marched(s, id)
  const lame = u.hp.legs <= 0
  const move = Math.min(most, lame ? Math.min(LAME_MOVE, setup.move) : setup.move + strideOf(s, id) + (u.fast ? FAST_MOVE : 0)), climb = lame ? 0 : setup.climb
  // Somebody who jumps goes over anything, but she can't come down on it.
  const walls = wallsFor(s, id), jumps = !lame && has(s, id, 'jump')
  const others = present(s).filter((o) => o.id !== id)
  const taken = new Set(others.map((o) => keyOf(o.x, o.z)))
  // Walking next to a standing foe stops her there. A machine stops nobody.
  const zones = has(s, id, 'slip') ? [] : others.filter((o) => !o.kneels && sideOf(s, o.id) !== sideOf(s, id) && !setupOf(s.mission, o.id).fixed)
  const seen = new Map<string, Step>([[keyOf(u.x, u.z), start]])
  let edge: Step[] = [start]
  for (let i = 0; i < move; i += 1) {
    const next: Step[] = []
    for (const here of edge) {
      if (i > 0 && zones.some((z) => distance(at(z), here.to) === 1)) continue
      // Nobody runs on ice but whoever laid it.
      if (i > 0 && setup.way !== 'freeze' && !setup.hovers && s.ground[keyOf(...here.to)]?.kind === 'ice') continue
      for (const d of DIRS) {
        const to: Tile = [here.to[0] + STEP[d][0], here.to[1] + STEP[d][1]]
        const k = keyOf(...to)
        if (!inside(s.mission, to) || seen.has(k) || (walls.has(k) && !jumps)) continue
        if (Math.abs(heightAt(s.mission, to) - heightAt(s.mission, here.to)) > climb) continue
        const step = { to, path: [...here.path, to] }
        seen.set(k, step)
        next.push(step)
      }
    }
    edge = next
  }
  return [...seen.values()].filter((p) => !taken.has(keyOf(...p.to)) && (p === start || !walls.has(keyOf(...p.to))))
}

/** Where a Collar takes her: on along her route, until somebody's standing in it, theirs or yours. */
export function marched(s: State, id: string): Step[] {
  const u = unitOf(s, id), { march, route } = setupOf(s.mission, id).collar!
  const from = route.findIndex((t) => same(t, at(u))), out: Step[] = [{ to: at(u), path: [at(u)] }]
  for (const to of route.slice(from + 1, from + 1 + (u.hp.legs > 0 ? march : LAME_MOVE))) {
    if (present(s).some((o) => same(at(o), to))) break
    out.push({ to, path: [...out.at(-1)!.path, to] })
  }
  return out
}

/** Where a lunge could take her that her feet can't: up to two tiles straight on from anywhere she can walk, past zones. */
export function lunges(s: State, id: string): Step[] {
  const u = unitOf(s, id), setup = setupOf(s.mission, id)
  if (setup.fixed || u.pinned || u.hp.legs <= 0) return []
  const steps = reachable(s, id), walls = wallsFor(s, id)
  const taken = new Set(present(s).filter((o) => o.id !== id).map((o) => keyOf(o.x, o.z)))
  const walked = new Set(steps.map((p) => keyOf(...p.to))), out = new Map<string, Step>()
  for (const from of steps) for (const d of DIRS) {
    let here = from.to, path = from.path
    for (let n = 0; n < LUNGE; n += 1) {
      const to: Tile = [here[0] + STEP[d][0], here[1] + STEP[d][1]], k = keyOf(...to)
      if (!inside(s.mission, to) || walls.has(k) || taken.has(k) || Math.abs(heightAt(s.mission, to) - heightAt(s.mission, here)) > setup.climb) break
      here = to; path = [...path, to]
      if (!walked.has(k) && (!out.has(k) || out.get(k)!.path.length > path.length)) out.set(k, { to, path })
    }
  }
  return [...out.values()]
}

const other = (arm: ArmSide): ArmSide => (arm === 'left' ? 'right' : 'left')
/** A long gun, or a short one: something with a barrel, that anchors and good eyes help. */
export const isGun = (w: Weapon): boolean => w.range[1] > 1 && w.pattern !== 'cone' && w.pattern !== 'line'
/** What that arm strikes with now, with all she's learned in it, or null if it can't. `where` is a tile she might strike from this
 * turn; left out, she's where she is. */
export function weaponOf(s: State, id: string, arm: ArmSide, where?: Tile): Weapon | null {
  const u = unitOf(s, id), setup = setupOf(s.mission, id), held = setup.arms[arm], what = held && ARMS[held], w = what && what.weapon
  // A freed woman has put down whatever they made her carry.
  if (!w || u.hp[arm] <= 0 || u.locked === arm || (!u.held && setup.collar)) return null
  if (what.both && (u.hp[other(arm)] <= 0 || u.locked === other(arm))) return null
  const mark = setup.marks?.[arm], dark = s.dark > s.time
  if (!mark && !dark && !setup.reach && !setup.skills && !setup.habit) return w
  const out: Weapon = { ...w, power: Math.round(w.power * MARKS[mark ?? 1]) }
  if (isGun(w)) {
    const settled = has(s, id, 'steady-aim') && (where ? same(where, at(u)) : u.still)
    out.range = [w.range[0], w.range[1] + (setup.reach ?? 0) + (settled ? 1 : 0)]
    // With the lights out nobody can aim further than she can see.
    if (dark && out.range[1] > DARK_REACH) out.range = [Math.min(w.range[0], DARK_REACH), DARK_REACH]
    if (has(s, id, 'high-ground')) out.high = true
  }
  if (does(s, id, 'sees-through')) out.clear = true
  if (has(s, id, 'plunge')) out.plunge = where ? Math.max(0, heightAt(s.mission, at(u)) - heightAt(s.mission, where)) : u.plunge
  return out
}
export const armedWith = (s: State, id: string): ArmSide[] => (['right', 'left'] as const).filter((a) => weaponOf(s, id, a))

/** Whether a weapon at `from` reaches `to`. Close work reaches one level up or down; a long gun gains a tile a level. */
export function reaches(s: State, w: Weapon, from: Tile, to: Tile): boolean {
  const d = distance(from, to), rise = heightAt(s.mission, from) - heightAt(s.mission, to)
  if (w.pattern === 'cone') return d > 0 && Math.abs(rise) <= 1 && coneTiles(s, from, toward(from, to), w.wide).some((t) => same(t, to))
  if (w.pattern === 'line') return d >= w.range[0] && d <= w.range[1] && Math.abs(rise) <= 1 && (from[0] === to[0] || from[1] === to[1])
  if (w.range[1] === 1) return d === 1 && Math.abs(rise) <= 1
  const far = w.range[1] + (w.range[1] >= LONG_FROM ? Math.max(0, rise) : 0)
  return d >= w.range[0] && d <= far
}

const RIGHT: Readonly<Record<Dir, Dir>> = { N: 'E', E: 'S', S: 'W', W: 'N' }
/** The tiles in front of somebody looking that way, by how far out and how far to each side. */
function ahead(s: State, [x, z]: Tile, dir: Dir, rows: readonly (readonly [out: number, side: number])[]): Tile[] {
  const [fx, fz] = STEP[dir], [rx, rz] = STEP[RIGHT[dir]]
  return rows.flatMap(([n, side]) => Array.from({ length: side * 2 + 1 }, (_, i): Tile => [x + fx * n + rx * (i - side), z + fz * n + rz * (i - side)])).filter((t) => inside(s.mission, t))
}
/** Where a flamer reaches: the tile in front and the three beyond it. A sweep is twice as many. */
export const coneTiles = (s: State, from: Tile, dir: Dir, wide?: boolean): Tile[] => ahead(s, from, dir, wide ? [[1, 1], [2, 2]] : [[1, 0], [2, 1]])
/** What somebody on watch covers: as far as her gun reaches, and wider the further out it gets. */
export function watchTiles(s: State, id: string, dir: Dir | null = unitOf(s, id).watching): Tile[] {
  const w = armedWith(s, id).map((arm) => weaponOf(s, id, arm)!).find(isGun)
  return w && dir ? ahead(s, at(unitOf(s, id)), dir, Array.from({ length: w.range[1] - w.range[0] + 1 }, (_, i) => [w.range[0] + i, Math.floor((w.range[0] + i) / 2)] as const)) : []
}

/** Whether that tile lies on the straight line between two others. */
export function crosses([x, z]: Tile, from: Tile, to: Tile): boolean {
  const dx = to[0] - from[0], dz = to[1] - from[1], length = Math.hypot(dx, dz)
  const along = ((x - from[0]) * dx + (z - from[1]) * dz) / length
  return along > 0 && along < length && Math.abs((x - from[0]) * dz - (z - from[1]) * dx) / length < 0.5
}
/** The cover a shot has to cross: a thing right beside the target, on the line from the shooter. Close work goes round it. */
export function coverBetween(s: State, from: Tile, to: Tile): string | null {
  if (distance(from, to) <= 1 || heightAt(s.mission, from) - heightAt(s.mission, to) >= 2) return null
  return s.cover.find((c) => distance(c.at, to) === 1 && crosses(c.at, from, to))?.id ?? null
}

export const tilesOf = (s: State): Tile[] => Array.from({ length: widthOf(s.mission) * depthOf(s.mission) }, (_, i) => [i % widthOf(s.mission), Math.floor(i / widthOf(s.mission))] as const)
