// Signature moves (docs/rpg/definition.md §9): a shape, which says who it touches, and a twist, which says what it does to
// them. Three Charge. Every pair works, because a twist with nobody to land on lands on whoever's beside her.
import { at, atPar, distance, heightAt, inside, isGuest, keyOf, present, same, setupOf, sideOf, solid, standing, STEP, toward, unitOf, wallsFor, DIRS } from './board'
import { tilesOf } from './reach'
import { sideOn } from './skills'
import { blowFrom, closest, dealt, showing } from './strike'
import { MARK_FOR, SIGN_COST, SIGN_DELAY, SIGN_MEND, SIGN_POWER, SIGN_REACH, WALL_HP } from './tuning'
import type { Aim, Cue, Dir, Part, State, Tile, Unit, Weapon } from './types'

const HARD: Weapon = { power: SIGN_POWER.line, range: [1, SIGN_REACH.line], pattern: 'one' }, LEAPT: Weapon = { power: SIGN_POWER.leap, range: [1, 1], pattern: 'one' }

/** The tiles a line runs along: over crates and people, and stopped by a wall. */
export function lineTiles(s: State, from: Tile, dir: Dir): Tile[] {
  const [dx, dz] = STEP[dir], stops = new Set(solid(s).map((t) => keyOf(...t))), out: Tile[] = []
  for (let i = 1; i <= SIGN_REACH.line; i += 1) { const t: Tile = [from[0] + dx * i, from[1] + dz * i]; if (!inside(s.mission, t) || stops.has(keyOf(...t))) break; out.push(t) }
  return out
}
/** The nine tiles of a field. */
export const fieldTiles = (s: State, [x, z]: Tile): Tile[] => [-1, 0, 1].flatMap((dz) => [-1, 0, 1].map((dx): Tile => [x + dx, z + dz])).filter((t) => inside(s.mission, t))
const foesOf = (s: State, id: string) => standing(s).filter((u) => sideOf(s, u.id) !== sideOf(s, id) && !u.held)
const matesOf = (s: State, id: string) => standing(s).filter((u) => sideOf(s, u.id) === sideOf(s, id) && !setupOf(s.mission, u.id).fixed && !isGuest(s, u.id))

/** Whether she could do it from `where`, pointed like that. */
export function canSign(s: State, id: string, where: Tile, aim: Aim): boolean {
  const sign = setupOf(s.mission, id).signature
  if (!sign || sign.shape !== aim.kind || unitOf(s, id).charge < SIGN_COST) return false
  if (aim.kind === 'line') { const on = lineTiles(s, where, aim.dir); return foesOf(s, id).some((f) => on.some((t) => same(t, at(f))) && showing(f, sideOn(s, f, where)).length > 0) }
  if (aim.kind === 'field') return inside(s.mission, aim.at) && distance(where, aim.at) <= SIGN_REACH.field
  if (aim.kind === 'swap') return aim.unit !== id && matesOf(s, id).some((u) => u.id === aim.unit && distance(where, at(u)) <= SIGN_REACH.swap)
  const t = foesOf(s, id).find((u) => u.id === aim.unit)
  if (!t) return false
  if (aim.kind === 'mark') return distance(where, at(t)) <= SIGN_REACH.mark
  const free = !wallsFor(s, id).has(keyOf(...aim.at)) && !present(s).some((o) => o.id !== id && same(at(o), aim.at)), seen = showing(t, sideOn(s, t, aim.at))
  return inside(s.mission, aim.at) && free && distance(where, aim.at) <= SIGN_REACH.leap && distance(aim.at, at(t)) === 1 && Math.abs(heightAt(s.mission, aim.at) - heightAt(s.mission, at(t))) <= 1 && seen.length > 0 && (!aim.part || seen.includes(aim.part))
}
/** Every way she could point it from there. */
export function signs(s: State, id: string, where: Tile = at(unitOf(s, id))): Aim[] {
  const shape = setupOf(s.mission, id).signature?.shape
  if (!shape || unitOf(s, id).charge < SIGN_COST) return []
  const all: Aim[] = shape === 'line' ? DIRS.map((dir) => ({ kind: 'line', dir }))
    : shape === 'field' ? tilesOf(s).map((t) => ({ kind: 'field', at: t }))
      : shape === 'leap' ? foesOf(s, id).flatMap((f) => DIRS.flatMap((d): Aim[] => { const t: Tile = [f.x + STEP[d][0], f.z + STEP[d][1]]; return showing(f, sideOn(s, f, t)).map((part) => ({ kind: 'leap', at: t, unit: f.id, part })) }))
        : s.units.map((u) => ({ kind: shape, unit: u.id }))
  return all.filter((a) => canSign(s, id, where, a))
}

/** She does it, on `s` as it stands after her move. */
export function sign(s: State, u: Unit, aim: Aim, cues: Cue[]): void {
  const { twist } = setupOf(s.mission, u.id).signature!, touched: Unit[] = []
  u.charge -= SIGN_COST
  const to: Tile = aim.kind === 'line' ? [u.x + STEP[aim.dir][0], u.z + STEP[aim.dir][1]] : 'at' in aim ? aim.at : at(unitOf(s, aim.unit))
  if (!same(to, at(u))) u.face = toward(at(u), to)
  cues.push({ kind: 'face', unit: u.id, face: u.face }, { kind: 'charge', unit: u.id, now: u.charge, why: 'spent' }, { kind: 'sign', unit: u.id, aim })
  s.happened.push({ kind: 'signature', by: u.id })
  const strike = (t: Unit, w: Weapon, pick?: Part) => {
    const seen = showing(t, sideOn(s, t, at(u))), part = pick && seen.includes(pick) ? pick : seen.includes('core') ? 'core' : closest(t, seen)
    const harder = twist === 'arms' && (part === 'left' || part === 'right') ? 1.5 : 1, blow = blowFrom(s, { ...w, power: atPar(s, w.power) }, at(u), t, 'sign')
    dealt(s, 'sign', u.id, t, part, Math.floor(blow.amount * harder), blow.dull, cues)
  }
  if (aim.kind === 'line') { const on = lineTiles(s, at(u), aim.dir); for (const f of foesOf(s, u.id).filter((x) => on.some((t) => same(t, at(x))) && showing(x, sideOn(s, x, at(u))).length)) { touched.push(f); if (!s.over) strike(f, HARD) } }
  else if (aim.kind === 'leap') { const t = unitOf(s, aim.unit); [u.x, u.z] = aim.at; u.face = toward(at(u), at(t)); cues.push({ kind: 'face', unit: u.id, face: u.face }); touched.push(t); strike(t, LEAPT, aim.part) }
  else if (aim.kind === 'swap') { const t = unitOf(s, aim.unit), mine = at(u); [u.x, u.z] = at(t); [t.x, t.z] = mine; touched.push(u, t) }
  else if (aim.kind === 'mark') { const t = unitOf(s, aim.unit); t.marked = s.time + MARK_FOR; cues.push({ kind: 'marked', unit: t.id }); touched.push(t) }
  else touched.push(...standing(s).filter((x) => !setupOf(s.mission, x.id).fixed && fieldTiles(s, aim.at).some((t) => same(t, at(x)))))
  if (s.over) return

  // The twist, on whichever of them it's for. Nobody there: whoever's beside her, or beside whoever she did it with.
  const up = (x: Unit) => x.here && !x.kneels, beside = (x: Unit) => [u, ...touched].some((o) => distance(at(x), at(o)) <= 1)
  const pick = (side: Unit[]) => { const hit = side.filter((x) => touched.includes(x)); return hit.length ? hit : side.filter(beside) }
  const foes = () => pick(foesOf(s, u.id)), mates = () => pick(matesOf(s, u.id))
  if (twist === 'later') for (const f of foes()) { f.next += SIGN_DELAY; cues.push({ kind: 'later', unit: f.id }) }
  if (twist === 'spill') for (const f of foes()) if (f.charge > 0) { f.charge = 0; cues.push({ kind: 'charge', unit: f.id, now: 0, why: 'spilled' }) }
  if (twist === 'arms' && aim.kind !== 'line' && aim.kind !== 'leap') for (const f of foes()) for (const arm of ['left', 'right'] as const) if (!s.over && up(f) && f.hp[arm] > 0) dealt(s, 'sign', u.id, f, arm, atPar(s, SIGN_POWER.arms), false, cues)
  if (twist === 'mend') for (const m of mates()) for (const part of ['core', 'right', 'left', 'legs'] as const) {
    const most = setupOf(s.mission, m.id).hp[part], was = m.hp[part]
    if (was < most) { m.hp[part] = Math.min(most, was + atPar(s, SIGN_MEND)); cues.push({ kind: 'mend', unit: m.id, part, was, now: m.hp[part] }) }
  }
  if (twist === 'shelter') for (const m of mates()) {
    const near = foesOf(s, u.id).sort((a, b) => distance(at(a), at(m)) - distance(at(b), at(m)))[0]
    if (!near) continue
    const [dx, dz] = STEP[toward(at(m), at(near))], t: Tile = [m.x + dx, m.z + dz]
    if (!inside(s.mission, t) || wallsFor(s, u.id).has(keyOf(...t)) || present(s).some((o) => same(at(o), t))) continue
    const id = `wall-${s.turns}-${m.id}`
    s.cover.push({ id, hp: atPar(s, WALL_HP), at: t })
    cues.push({ kind: 'walled', cover: id, at: t })
  }
}
