import { at, fromSide, heightAt, inside, isGuest, keyOf, present, same, setupOf, sideOf, standing, toward, unitOf, distance, wallsFor } from './board'
import { lunges, reachable, tilesOf, weaponOf } from './reach'
import { checkStrike, exchange } from './strike'
import { CHARGE_MAX, FREED_SOON, HOLD_CHARGE, HOLD_SOONER, LAME_LATER, LUNGE, OPEN_COST } from './tuning'
import { RpgError, type Cue, type Dir, type Mission, type State, type Tile, type Turn, type Unit } from './types'

export interface Took { state: State; cues: Cue[] }

export function begin(mission: Mission, seed: number): Took {
  const s: State = {
    mission, seed, time: 0, turns: 0, acting: null, over: null, happened: [], found: [],
    units: mission.units.map((u) => ({ id: u.id, x: u.at[0], z: u.at[1], face: u.face, hp: { ...u.hp }, charge: u.charge, next: u.first, kneels: false, here: !u.arrives, held: !!u.collar, pinned: false })),
    counts: mission.counts.map((c) => ({ id: c.id, at: c.at })),
    cover: mission.cover.map((c) => ({ id: c.id, hp: c.hp })),
  }
  const taken = new Set<string>()
  for (const u of standing(s)) {
    const k = keyOf(u.x, u.z)
    if (!inside(mission, at(u)) || taken.has(k)) throw new RpgError(`${mission.id}: ${u.id} can’t stand on ${k}`)
    taken.add(k)
  }
  const cues: Cue[] = []
  advance(s, cues)
  return { state: s, cues }
}

/** Everyone who takes turns, soonest first. A tie goes to the crew, then to the mission's order. */
function order(s: State): Unit[] {
  const rank = (u: Unit) => s.mission.units.findIndex((x) => x.id === u.id) + (sideOf(s, u.id) === 'crew' ? 0 : 1000)
  return s.units.filter((u) => !u.kneels && !setupOf(s.mission, u.id).fixed).sort((a, b) => a.next - b.next || rank(a) - rank(b))
}

/** On to whoever is next, or to a count if that lands first. */
function advance(s: State, cues: Cue[]) {
  if (!s.over && !standing(s).some((u) => sideOf(s, u.id) === 'crew' && !isGuest(s, u.id))) s.over = { won: false, why: 'all-down' }
  // Nobody left to stop her, and nobody coming: she's as good as home, so nobody has to walk it.
  if (!s.over && s.mission.goal.kind === 'rescue' && !unitOf(s, s.mission.goal.unit).held && !s.units.some((u) => !u.kneels && sideOf(s, u.id) === 'foe')) s.over = { won: true }
  while (!s.over) {
    const who = order(s)[0]!, count = [...s.counts].sort((a, b) => a.at - b.at)[0]
    if (count && count.at <= who.next) {
      s.time = count.at
      s.counts = s.counts.filter((c) => c !== count)
      cues.push({ kind: 'blow', count: count.id })
      if (s.mission.goal.kind === 'cancel' && s.mission.goal.count === count.id) s.over = { won: false, why: 'count' }
      continue
    }
    s.time = who.next
    s.acting = who.id
    cues.push({ kind: 'turn', unit: who.id })
    if (!who.here) {
      ;[who.x, who.z] = roomBy(s, who)
      who.here = true
      cues.push({ kind: 'arrive', unit: who.id, at: at(who) })
    }
    // A freed woman isn't fighting, and a held one isn't choosing: neither earns Charge.
    if (!setupOf(s.mission, who.id).collar) earn(who, 1, 'turn', cues)
    return
  }
  s.acting = null
  cues.push({ kind: 'over', ending: s.over })
}

/** Where somebody arriving can stand: her own tile, or the nearest one free on the same level. */
function roomBy(s: State, u: Unit): Tile {
  const walls = wallsFor(s, u.id), taken = new Set(present(s).map((o) => keyOf(o.x, o.z))), level = heightAt(s.mission, at(u))
  return tilesOf(s).filter((t) => !walls.has(keyOf(...t)) && !taken.has(keyOf(...t)) && heightAt(s.mission, t) === level).sort((a, b) => distance(a, at(u)) - distance(b, at(u)))[0]!
}

function earn(u: Unit, n: number, why: 'turn' | 'hold', cues: Cue[]) {
  const now = Math.min(CHARGE_MAX, u.charge + n)
  if (now === u.charge) return
  u.charge = now
  cues.push({ kind: 'charge', unit: u.id, now, why })
}

/** Which way she looks when she hasn't struck: at the nearest foe on her feet who can move, else the way she walked. */
function lookout(s: State, u: Unit, walked: Dir | null): Dir {
  const foes = standing(s).filter((o) => sideOf(s, o.id) !== sideOf(s, u.id) && !setupOf(s.mission, o.id).fixed)
    .sort((a, b) => distance(at(a), at(u)) - distance(at(b), at(u)))
  return foes[0] ? toward(at(u), at(foes[0])) : walked ?? u.face
}

/** Her move, her strike and everything it sets off, before the clock moves on. The forecast stops here. */
export function take(before: State, turn: Turn): Took {
  if (before.over || before.acting !== turn.unit) throw new RpgError('It isn’t her turn.')
  const me = unitOf(before, turn.unit)
  let step = reachable(before, turn.unit).find((p) => same(p.to, turn.to)), lunge = 0
  if (!step && turn.strike?.charged && me.charge > 0 && weaponOf(before, turn.unit, turn.strike.arm)?.charged === 'lunge') {
    step = lunges(before, turn.unit).find((p) => same(p.to, turn.to))
    lunge = LUNGE
  }
  if (!step) throw new RpgError('She can’t get there.')
  if (turn.strike) checkStrike(before, turn.unit, step.to, turn.strike)
  if (turn.open && !canOpen(before, turn.unit, step.to, turn.open)) throw new RpgError('The Collar opens from behind her, for two Charge.')
  // The mission never changes, so only what does is copied.
  const s: State = { ...before, units: before.units.map((u) => ({ ...u, hp: { ...u.hp } })), counts: before.counts.map((c) => ({ ...c })), cover: before.cover.map((c) => ({ ...c })), happened: [...before.happened], found: [...before.found] }
  const u = unitOf(s, turn.unit), cues: Cue[] = [], moved = step.path.length > 1
  if (moved) {
    ;[u.x, u.z] = step.to
    u.face = toward(step.path.at(-2)!, step.to)
    cues.push({ kind: 'move', unit: u.id, path: step.path, ...(lunge && { lunge }) })
    arrive(s, u, cues)
  }
  if (s.over) return { state: s, cues }
  if (turn.strike) exchange(s, u.id, turn.strike, cues)
  else if (turn.open) open(s, u, unitOf(s, turn.open), cues)
  else {
    u.face = turn.face ?? lookout(s, u, moved ? u.face : null)
    cues.push({ kind: 'face', unit: u.id, face: u.face })
    if (!setupOf(s.mission, u.id).collar) earn(u, HOLD_CHARGE, 'hold', cues)
  }
  s.turns += 1
  u.pinned = false
  u.next += setupOf(s.mission, u.id).every * (turn.strike || turn.open || moved ? 1 : HOLD_SOONER) * (u.hp.legs > 0 ? 1 : LAME_LATER)
  return { state: s, cues }
}

/** Whether she could open that Collar from `where`: right behind her, with two Charge saved. */
export function canOpen(s: State, unit: string, where: Tile, whom: string): boolean {
  const t = s.units.find((x) => x.id === whom)
  return !!t?.held && !isGuest(s, unit) && unitOf(s, unit).charge >= OPEN_COST && distance(where, at(t)) === 1 && fromSide(t, where) === 'back'
    && Math.abs(heightAt(s.mission, where) - heightAt(s.mission, at(t))) <= 1
}
function open(s: State, u: Unit, t: Unit, cues: Cue[]) {
  u.charge -= OPEN_COST
  u.face = toward(at(u), at(t))
  cues.push({ kind: 'face', unit: u.id, face: u.face }, { kind: 'charge', unit: u.id, now: u.charge, why: 'spent' }, { kind: 'open', unit: u.id, whom: t.id })
  t.held = t.pinned = false
  t.next = s.time + FREED_SOON
  s.happened.push({ kind: 'opened', by: u.id, whom: t.id })
}
/** What the tile she's stopped on means: the way out, the line, or something worth picking up. */
function arrive(s: State, u: Unit, cues: Cue[]) {
  const { goal, prizes = [] } = s.mission
  if (goal.kind === 'rescue' && goal.unit === u.id) {
    if (u.held ? same(at(u), setupOf(s.mission, u.id).collar!.route.at(-1)!) : goal.exit.some((t) => same(t, at(u)))) s.over = u.held ? { won: false, why: 'taken' } : { won: true }
    return
  }
  const prize = prizes.find((p) => same(p.at, at(u)) && !s.found.includes(p.id))
  if (!prize || sideOf(s, u.id) !== 'crew') return
  s.found.push(prize.id)
  cues.push({ kind: 'prize', unit: u.id, prize: prize.id })
}

/** One whole turn, and on to the next one. */
export function play(before: State, turn: Turn): Took {
  const { state, cues } = take(before, turn)
  advance(state, cues)
  return { state, cues }
}

export type Upcoming = { kind: 'unit'; id: string; at: number } | { kind: 'count'; id: string; at: number }
/** The strip across the top: the next turns, with the big attacks between them. `after` shows it as a turn would leave it. */
export function upcoming(s: State, n: number): Upcoming[] {
  const clocks = order(s).map((u) => ({ id: u.id, at: u.next, every: setupOf(s.mission, u.id).every * (u.hp.legs > 0 ? 1 : LAME_LATER) }))
  const out: Upcoming[] = []
  const counts = [...s.counts].sort((a, b) => a.at - b.at)
  while (out.length < n && clocks.length) {
    // `order` broke the ties, and a stable pick keeps them.
    const next = clocks.reduce((a, b) => (b.at < a.at ? b : a))
    if (counts[0] && counts[0].at <= next.at) {
      const c = counts.shift()!
      out.push({ kind: 'count', id: c.id, at: c.at })
      if (s.mission.goal.kind === 'cancel' && s.mission.goal.count === c.id) break
      continue
    }
    out.push({ kind: 'unit', id: next.id, at: next.at })
    next.at += next.every
  }
  return out
}
