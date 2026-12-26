import { ARMS, DARK_REACH, LAME_MOVE, LONG_FROM, LUNGE } from './tuning'
import { at, braced, depthOf, DIRS, distance, heightAt, inside, keyOf, present, same, setupOf, sideOf, STEP, unitOf, wallsFor, widthOf } from './board'
import type { ArmSide, State, Tile, Weapon } from './types'

export interface Step { to: Tile; path: readonly Tile[] }

/** Everywhere she can end her move, with the way there. Her own tile comes first. */
export function reachable(s: State, id: string): Step[] {
  const u = unitOf(s, id), setup = setupOf(s.mission, id)
  const start: Step = { to: at(u), path: [at(u)] }
  if (setup.fixed || u.pinned || braced(s, id)) return [start]
  if (u.held) return marched(s, id)
  const lame = u.hp.legs <= 0
  const move = lame ? Math.min(LAME_MOVE, setup.move) : setup.move, climb = lame ? 0 : setup.climb
  const walls = wallsFor(s, id)
  const others = present(s).filter((o) => o.id !== id)
  const taken = new Set(others.map((o) => keyOf(o.x, o.z)))
  // Walking next to a standing foe stops her there. A machine stops nobody.
  const zones = others.filter((o) => !o.kneels && sideOf(s, o.id) !== sideOf(s, id) && !setupOf(s.mission, o.id).fixed)
  const seen = new Map<string, Step>([[keyOf(u.x, u.z), start]])
  let edge: Step[] = [start]
  for (let i = 0; i < move; i += 1) {
    const next: Step[] = []
    for (const here of edge) {
      if (i > 0 && zones.some((z) => distance(at(z), here.to) === 1)) continue
      for (const d of DIRS) {
        const to: Tile = [here.to[0] + STEP[d][0], here.to[1] + STEP[d][1]]
        const k = keyOf(...to)
        if (!inside(s.mission, to) || seen.has(k) || walls.has(k)) continue
        if (Math.abs(heightAt(s.mission, to) - heightAt(s.mission, here.to)) > climb) continue
        const step = { to, path: [...here.path, to] }
        seen.set(k, step)
        next.push(step)
      }
    }
    edge = next
  }
  return [...seen.values()].filter((p) => !taken.has(keyOf(...p.to)))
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

export function weaponOf(s: State, id: string, arm: ArmSide): Weapon | null {
  const u = unitOf(s, id), held = setupOf(s.mission, id).arms[arm]
  const setup = setupOf(s.mission, id), w = held && ARMS[held].weapon
  // A freed woman has put down whatever they made her carry.
  if (!w || u.hp[arm] <= 0 || (!u.held && setup.collar)) return null
  // With the lights out nobody can aim further than she can see.
  if (s.dark > s.time && w.range[1] > DARK_REACH) return { ...w, range: [Math.min(w.range[0], DARK_REACH), DARK_REACH] }
  return setup.reach && w.range[1] > 1 ? { ...w, range: [w.range[0], w.range[1] + setup.reach] } : w
}
export const armedWith = (s: State, id: string): ArmSide[] => (['right', 'left'] as const).filter((a) => weaponOf(s, id, a))

/** Whether a weapon at `from` reaches `to`. Close work reaches one level up or down; a long gun gains a tile a level. */
export function reaches(s: State, w: Weapon, from: Tile, to: Tile): boolean {
  const d = distance(from, to), rise = heightAt(s.mission, from) - heightAt(s.mission, to)
  if (w.range[1] === 1) return d === 1 && Math.abs(rise) <= 1
  const far = w.range[1] + (w.range[1] >= LONG_FROM ? Math.max(0, rise) : 0)
  return d >= w.range[0] && d <= far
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
