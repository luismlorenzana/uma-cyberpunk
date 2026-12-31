// Signature moves (docs/rpg/definition.md §9): a shape, which says who it touches, and a twist, which says what it does to
// them. Three Charge. Every pair works, because a twist with nobody to land on lands on whoever's beside her.
import { at, atPar, distance, heightAt, inside, isGuest, keyOf, present, same, setupOf, sideOf, solid, standing, STEP, toward, unitOf, wallsFor, DIRS } from './board'
import { inSight } from './foes'
import { coneTiles, tilesOf } from './reach'
import { sideOn } from './skills'
import { blowFrom, charge, closest, dealt, push, shock, showing } from './strike'
import { around, pour } from './terrain'
import { BARE_FOR, FALL, MARK_FOR, SIGN_COST, SIGN_DELAY, SIGN_MEND, SIGN_POWER, SIGN_PUSH, SIGN_REACH, WALL_HP } from './tuning'
import type { Aim, Cue, Dir, Part, State, Tile, Unit, Weapon } from './types'

const hard = (s: State, power: number): Weapon => ({ power: atPar(s, power), range: [1, SIGN_REACH.line], pattern: 'one' })

/** The tiles a line runs along: over crates and people, and stopped by a wall. */
export function lineTiles(s: State, from: Tile, dir: Dir): Tile[] {
  const [dx, dz] = STEP[dir], stops = new Set(solid(s).map((t) => keyOf(...t))), out: Tile[] = []
  for (let i = 1; i <= SIGN_REACH.line; i += 1) { const t: Tile = [from[0] + dx * i, from[1] + dz * i]; if (!inside(s.mission, t) || stops.has(keyOf(...t))) break; out.push(t) }
  return out
}
/** The nine tiles of a field. A ring is the same nine, round her, without her own. */
export const fieldTiles = (s: State, [x, z]: Tile): Tile[] => [-1, 0, 1].flatMap((dz) => [-1, 0, 1].map((dx): Tile => [x + dx, z + dz])).filter((t) => inside(s.mission, t))
/** The tiles a line, a cone or a ring covers from there. */
export function signTiles(s: State, where: Tile, aim: Aim): Tile[] {
  if (aim.kind === 'line') return lineTiles(s, where, aim.dir)
  if (aim.kind === 'cone') return coneTiles(s, where, aim.dir, true)
  if (aim.kind === 'field') return fieldTiles(s, aim.at)
  return aim.kind === 'ring' ? fieldTiles(s, where).filter((t) => !same(t, where)) : []
}
const foesOf = (s: State, id: string) => standing(s).filter((u) => sideOf(s, u.id) !== sideOf(s, id) && !u.held)
const matesOf = (s: State, id: string) => standing(s).filter((u) => sideOf(s, u.id) === sideOf(s, id) && !setupOf(s.mission, u.id).fixed && !isGuest(s, u.id))
const moves = (s: State, u: Unit) => !setupOf(s.mission, u.id).fixed && !setupOf(s.mission, u.id).steady
const level = (s: State, a: Tile, b: Tile) => Math.abs(heightAt(s.mission, a) - heightAt(s.mission, b)) <= 1
const free = (s: State, id: string, t: Tile, but: string[] = []) => inside(s.mission, t) && !wallsFor(s, id).has(keyOf(...t)) && !present(s).some((o) => o.id !== id && !but.includes(o.id) && same(at(o), t))
/** The tile in front of her that a pull would bring somebody to, or null: she has to be straight ahead, with nothing between. */
function pulledTo(s: State, id: string, where: Tile, t: Unit): Tile | null {
  const n = distance(where, at(t))
  if ((where[0] !== t.x && where[1] !== t.z) || n < 2 || n > SIGN_REACH.pull) return null
  const [dx, dz] = STEP[toward(where, at(t))]
  return Array.from({ length: n - 1 }, (_, i): Tile => [where[0] + dx * (i + 1), where[1] + dz * (i + 1)]).every((k) => free(s, id, k, [id])) ? [where[0] + dx, where[1] + dz] : null
}

/** Whether she could do it from `where`, pointed like that. */
export function canSign(s: State, id: string, where: Tile, aim: Aim): boolean {
  const sign = setupOf(s.mission, id).signature
  if (!sign || sign.shape !== aim.kind || unitOf(s, id).charge < SIGN_COST) return false
  if (aim.kind === 'line' || aim.kind === 'cone' || aim.kind === 'ring') { const on = signTiles(s, where, aim); return foesOf(s, id).some((f) => on.some((t) => same(t, at(f))) && inSight(f, where) && showing(f, sideOn(s, f, where)).length > 0) }
  if (aim.kind === 'field') return inside(s.mission, aim.at) && distance(where, aim.at) <= SIGN_REACH.field
  if (aim.kind === 'swap') return aim.unit !== id && matesOf(s, id).some((u) => u.id === aim.unit && distance(where, at(u)) <= SIGN_REACH.swap)
  const t = foesOf(s, id).find((u) => u.id === aim.unit)
  if (!t || !inSight(t, where)) return false
  if (aim.kind === 'mark') return distance(where, at(t)) <= SIGN_REACH.mark
  if (aim.kind === 'push') return moves(s, t) && distance(where, at(t)) === 1 && level(s, where, at(t))
  if (aim.kind === 'pull') return moves(s, t) && !!pulledTo(s, id, where, t)
  if (aim.kind === 'throw') return moves(s, t) && distance(where, at(t)) === 1 && level(s, where, at(t)) && distance(where, aim.at) <= SIGN_REACH.throw && !same(aim.at, where) && !same(aim.at, at(t)) && free(s, t.id, aim.at, [id])
  const seen = showing(t, sideOn(s, t, aim.at))
  return free(s, id, aim.at) && distance(where, aim.at) <= SIGN_REACH.leap && distance(aim.at, at(t)) === 1 && level(s, aim.at, at(t)) && seen.length > 0 && (!aim.part || seen.includes(aim.part))
}
/** Every way she could point it from there. */
export function signs(s: State, id: string, where: Tile = at(unitOf(s, id))): Aim[] {
  const shape = setupOf(s.mission, id).signature?.shape
  if (!shape || unitOf(s, id).charge < SIGN_COST) return []
  const all: Aim[] = shape === 'line' || shape === 'cone' ? DIRS.map((dir) => ({ kind: shape, dir }))
    : shape === 'ring' ? [{ kind: shape }]
      : shape === 'field' ? tilesOf(s).map((t) => ({ kind: shape, at: t }))
        : shape === 'throw' ? foesOf(s, id).filter((f) => distance(at(f), where) === 1).flatMap((f) => tilesOf(s).map((t): Aim => ({ kind: shape, unit: f.id, at: t })))
          : shape === 'leap' ? foesOf(s, id).flatMap((f) => DIRS.flatMap((d): Aim[] => { const t: Tile = [f.x + STEP[d][0], f.z + STEP[d][1]]; return showing(f, sideOn(s, f, t)).map((part) => ({ kind: shape, at: t, unit: f.id, part })) }))
            : s.units.map((u) => ({ kind: shape, unit: u.id }))
  return all.filter((a) => canSign(s, id, where, a))
}

/** She does it, on `s` as it stands after her move. */
export function sign(s: State, u: Unit, aim: Aim, cues: Cue[]): void {
  const { twist } = setupOf(s.mission, u.id).signature!, touched: Unit[] = [], up = (x: Unit) => x.here && !x.kneels
  u.charge -= SIGN_COST
  if (aim.kind !== 'ring') {
    const to: Tile = 'dir' in aim ? [u.x + STEP[aim.dir][0], u.z + STEP[aim.dir][1]] : aim.kind === 'throw' || !('at' in aim) ? at(unitOf(s, aim.unit)) : aim.at
    if (!same(to, at(u))) u.face = toward(at(u), to)
  }
  cues.push({ kind: 'face', unit: u.id, face: u.face }, { kind: 'charge', unit: u.id, now: u.charge, why: 'spent' }, { kind: 'sign', unit: u.id, aim })
  s.happened.push({ kind: 'signature', by: u.id })
  // A bare twist comes first, so what follows lands in full.
  const touch = (t: Unit) => { touched.push(t); if (twist === 'bare' && sideOf(s, t.id) !== sideOf(s, u.id)) { t.bared = s.time + BARE_FOR; cues.push({ kind: 'bared', unit: t.id }) } }
  const strike = (t: Unit, power: number, pick?: Part) => {
    if (s.over || !up(t)) return
    const seen = showing(t, sideOn(s, t, at(u)))
    if (!seen.length) return
    // Left to herself she goes for the Core, or for whatever her twist is hardest on.
    const best = seen.filter((p) => (twist === 'arms' ? p === 'left' || p === 'right' : p === (twist === 'legs' ? 'legs' : 'core')))
    const part = pick && seen.includes(pick) ? pick : closest(t, best.length ? best : seen)
    const harder = (twist === 'arms' && (part === 'left' || part === 'right')) || (twist === 'legs' && part === 'legs') ? 1.5 : 1, blow = blowFrom(s, hard(s, power), at(u), t, 'sign')
    dealt(s, 'sign', u.id, t, part, Math.floor(blow.amount * harder), blow.dull, cues)
  }
  /** What a throw or a drag does to her Legs, or her Core once they're gone. */
  const jolt = (t: Unit, power: number) => { if (!s.over && up(t)) { const part = t.hp.legs > 0 ? 'legs' : 'core'; dealt(s, 'sign', u.id, t, part, Math.floor(atPar(s, power) * (twist === 'legs' && part === 'legs' ? 1.5 : 1)), false, cues) } }
  const send = (t: Unit, path: Tile[], fell = 0) => { [t.x, t.z] = path.at(-1)!; cues.push({ kind: 'push', unit: t.id, by: u.id, path, fell, into: null }) }

  if (aim.kind === 'line' || aim.kind === 'cone' || aim.kind === 'ring') {
    const on = signTiles(s, at(u), aim), power = SIGN_POWER[aim.kind]
    for (const f of foesOf(s, u.id).filter((x) => on.some((t) => same(t, at(x))) && inSight(x, at(u)) && showing(x, sideOn(s, x, at(u))).length)) { touch(f); strike(f, power) }
  } else if (aim.kind === 'leap') { const t = unitOf(s, aim.unit); [u.x, u.z] = aim.at; u.face = toward(at(u), at(t)); cues.push({ kind: 'face', unit: u.id, face: u.face }); touch(t); strike(t, SIGN_POWER.leap, aim.part) }
  else if (aim.kind === 'throw') {
    const t = unitOf(s, aim.unit), from = at(t), drop = Math.max(0, heightAt(s.mission, from) - heightAt(s.mission, aim.at))
    touch(t); send(t, [from, aim.at], drop); jolt(t, SIGN_POWER.throw + FALL * drop); shock(s, u.id, t, [aim.at], cues)
  } else if (aim.kind === 'pull') {
    // She comes in back first, so whoever's next has the best of her.
    const t = unitOf(s, aim.unit), from = at(t), to = pulledTo(s, u.id, at(u), t)!, [dx, dz] = STEP[toward(from, to)]
    touch(t); send(t, Array.from({ length: distance(from, to) + 1 }, (_, i): Tile => [from[0] + dx * i, from[1] + dz * i]))
    t.face = toward(at(u), at(t)); cues.push({ kind: 'face', unit: t.id, face: t.face })
    jolt(t, SIGN_POWER.pull); shock(s, u.id, t, [to], cues)
  } else if (aim.kind === 'push') { const t = unitOf(s, aim.unit); touch(t); strike(t, SIGN_POWER.push); if (!s.over && up(t)) push(s, u.id, t, at(u), SIGN_PUSH, cues) }
  else if (aim.kind === 'swap') { const t = unitOf(s, aim.unit), mine = at(u); [u.x, u.z] = at(t); [t.x, t.z] = mine; touch(u); touch(t) }
  else if (aim.kind === 'mark') { const t = unitOf(s, aim.unit); t.marked = s.time + MARK_FOR; cues.push({ kind: 'marked', unit: t.id }); touch(t) }
  else for (const x of standing(s)) if (!setupOf(s.mission, x.id).fixed && fieldTiles(s, aim.at).some((t) => same(t, at(x))) && inSight(x, at(u))) touch(x)
  if (s.over) return

  // The twist, on whichever of them it's for. Nobody there: whoever's beside her, or beside whoever she did it with.
  const beside = (x: Unit) => [u, ...touched].some((o) => distance(at(x), at(o)) <= 1)
  const pick = (side: Unit[]) => { const hit = side.filter((x) => touched.includes(x)); return hit.length ? hit : side.filter(beside) }
  // Nobody out of sight takes a twist, wherever it lands (docs/foes.md, `unseen`).
  const foes = () => pick(foesOf(s, u.id).filter((f) => inSight(f, at(u)))), mates = () => pick(matesOf(s, u.id)), struck = aim.kind !== 'swap' && aim.kind !== 'mark' && aim.kind !== 'field'
  if (twist === 'later') for (const f of foes()) { f.next += SIGN_DELAY; cues.push({ kind: 'later', unit: f.id }) }
  if (twist === 'sooner') { u.next -= SIGN_DELAY; cues.push({ kind: 'sooner', unit: u.id }) }
  if (twist === 'spill') for (const f of foes()) if (f.charge > 0) { f.charge = 0; cues.push({ kind: 'charge', unit: f.id, now: 0, why: 'spilled' }) }
  if (twist === 'bare' && !touched.some((x) => sideOf(s, x.id) !== sideOf(s, u.id))) for (const f of foes()) { f.bared = s.time + BARE_FOR; cues.push({ kind: 'bared', unit: f.id }) }
  // Harder on a part it couldn't have hit for itself: a little on the arms, or the Legs, of each.
  if (twist === 'arms' && aim.kind !== 'line' && aim.kind !== 'leap' && aim.kind !== 'cone' && aim.kind !== 'ring') for (const f of foes()) for (const arm of ['left', 'right'] as const) if (!s.over && up(f) && f.hp[arm] > 0) dealt(s, 'sign', u.id, f, arm, atPar(s, SIGN_POWER.arms), false, cues)
  if (twist === 'legs' && (!struck || aim.kind === 'push')) for (const f of foes()) if (!s.over && up(f) && f.hp.legs > 0) dealt(s, 'sign', u.id, f, 'legs', atPar(s, SIGN_POWER.legs), false, cues)
  if (twist === 'burn' || twist === 'soak') {
    const under = foes()
    charge(s, u.id, cues, () => pour(s, twist === 'burn' ? under.map(at) : under.flatMap((f) => around(s, at(f))), twist === 'burn' ? 'fire' : 'water', cues))
    // Soaked through, she isn't going anywhere for a turn.
    if (twist === 'soak') for (const f of under) if (up(f)) { f.pinned = true; cues.push({ kind: 'pinned', unit: f.id }) }
  }
  if (twist === 'mend') for (const m of mates()) for (const part of ['core', 'right', 'left', 'legs'] as const) {
    const most = setupOf(s.mission, m.id).hp[part], was = m.hp[part]
    if (was < most) { m.hp[part] = Math.min(most, was + atPar(s, SIGN_MEND)); cues.push({ kind: 'mend', unit: m.id, part, was, now: m.hp[part] }) }
  }
  if (twist === 'shelter') for (const m of mates()) {
    // Between her and the nearest foe there's room for it on that side of.
    const t = foesOf(s, u.id).sort((a, b) => distance(at(a), at(m)) - distance(at(b), at(m))).map((f): Tile => { const [dx, dz] = STEP[toward(at(m), at(f))]; return [m.x + dx, m.z + dz] })
      .find((k) => inside(s.mission, k) && !wallsFor(s, u.id).has(keyOf(...k)) && !present(s).some((o) => same(at(o), k)))
    if (!t) continue
    const id = `wall-${s.turns}-${m.id}`
    s.cover.push({ id, hp: atPar(s, WALL_HP), at: t })
    cues.push({ kind: 'walled', cover: id, at: t })
  }
}
