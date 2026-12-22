import { ARMS, LAME_MOVE, LONG_FROM } from './tuning'
import { at, depthOf, DIRS, distance, heightAt, inside, keyOf, present, setupOf, sideOf, STEP, unitOf, wallsFor, widthOf } from './board'
import type { ArmSide, State, Tile, Weapon } from './types'

export interface Step { to: Tile; path: readonly Tile[] }

/** Everywhere she can end her move, with the way there. Her own tile comes first. */
export function reachable(s: State, id: string): Step[] {
  const u = unitOf(s, id), setup = setupOf(s.mission, id)
  const start: Step = { to: at(u), path: [at(u)] }
  if (setup.fixed) return [start]
  const lame = u.hp.legs <= 0
  const move = lame ? LAME_MOVE : setup.move, climb = lame ? 0 : setup.climb
  const walls = wallsFor(s, id)
  const others = present(s).filter((o) => o.id !== id)
  const taken = new Set(others.map((o) => keyOf(o.x, o.z)))
  // Walking next to a standing foe stops her there. A machine stops nobody.
  const zones = others.filter((o) => !o.kneels && sideOf(s, o.id) !== setup.side && !setupOf(s.mission, o.id).fixed)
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

export function weaponOf(s: State, id: string, arm: ArmSide): Weapon | null {
  const u = unitOf(s, id), held = setupOf(s.mission, id).arms[arm]
  return held && u.hp[arm] > 0 ? ARMS[held].weapon ?? null : null
}
export const armedWith = (s: State, id: string): ArmSide[] => (['right', 'left'] as const).filter((a) => weaponOf(s, id, a))

/** Whether a weapon at `from` reaches `to`. Close work reaches one level up or down; a long gun gains a tile a level. */
export function reaches(s: State, w: Weapon, from: Tile, to: Tile): boolean {
  const d = distance(from, to), rise = heightAt(s.mission, from) - heightAt(s.mission, to)
  if (w.range[1] === 1) return d === 1 && Math.abs(rise) <= 1
  const far = w.range[1] + (w.range[1] >= LONG_FROM ? Math.max(0, rise) : 0)
  return d >= w.range[0] && d <= far
}

/** The cover a shot has to cross: a thing right beside the target, on the line from the shooter. Close work goes round it. */
export function coverBetween(s: State, from: Tile, to: Tile): string | null {
  if (distance(from, to) <= 1 || heightAt(s.mission, from) - heightAt(s.mission, to) >= 2) return null
  for (const c of s.cover) {
    const tile = s.mission.cover.find((k) => k.id === c.id)!.at
    if (distance(tile, to) !== 1) continue
    const dx = to[0] - from[0], dz = to[1] - from[1], length = Math.hypot(dx, dz)
    const along = ((tile[0] - from[0]) * dx + (tile[1] - from[1]) * dz) / length
    const off = Math.abs((tile[0] - from[0]) * dz - (tile[1] - from[1]) * dx) / length
    if (along > 0 && along < length && off < 0.5) return c.id
  }
  return null
}

export const tilesOf = (s: State): Tile[] => Array.from({ length: widthOf(s.mission) * depthOf(s.mission) }, (_, i) => [i % widthOf(s.mission), Math.floor(i / widthOf(s.mission))] as const)
