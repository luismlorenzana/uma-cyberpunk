import { at, inside, keyOf, setupOf, sideOf, standing, toward, unitOf, distance } from './board'
import { reachable } from './reach'
import { checkStrike, exchange } from './strike'
import { CHARGE_MAX, HOLD_CHARGE, HOLD_SOONER, LAME_LATER } from './tuning'
import { RpgError, type Cue, type Dir, type Mission, type State, type Turn, type Unit } from './types'

export interface Took { state: State; cues: Cue[] }

export function begin(mission: Mission, seed: number): Took {
  const s: State = {
    mission, seed, time: 0, turns: 0, acting: null, over: null, happened: [],
    units: mission.units.map((u) => ({ id: u.id, x: u.at[0], z: u.at[1], face: u.face, hp: { ...u.hp }, charge: u.charge, next: u.first, kneels: false })),
    counts: mission.counts.map((c) => ({ id: c.id, at: c.at })),
    cover: mission.cover.map((c) => ({ id: c.id, hp: c.hp })),
  }
  const taken = new Set<string>()
  for (const u of s.units) {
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
  return standing(s).filter((u) => !setupOf(s.mission, u.id).fixed).sort((a, b) => a.next - b.next || rank(a) - rank(b))
}

/** On to whoever is next, or to a count if that lands first. */
function advance(s: State, cues: Cue[]) {
  if (!s.over && !standing(s).some((u) => sideOf(s, u.id) === 'crew')) s.over = { won: false, why: 'all-down' }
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
    earn(who, 1, 'turn', cues)
    return
  }
  s.acting = null
  cues.push({ kind: 'over', ending: s.over })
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
  const step = reachable(before, turn.unit).find((p) => p.to[0] === turn.to[0] && p.to[1] === turn.to[1])
  if (!step) throw new RpgError('She can’t get there.')
  if (turn.strike) checkStrike(before, turn.unit, step.to, turn.strike)
  // The mission never changes, so only what does is copied.
  const s: State = { ...before, units: before.units.map((u) => ({ ...u, hp: { ...u.hp } })), counts: before.counts.map((c) => ({ ...c })), cover: before.cover.map((c) => ({ ...c })), happened: [...before.happened] }
  const u = unitOf(s, turn.unit), cues: Cue[] = [], moved = step.path.length > 1
  if (moved) {
    ;[u.x, u.z] = step.to
    u.face = toward(step.path.at(-2)!, step.to)
    cues.push({ kind: 'move', unit: u.id, path: step.path })
  }
  if (turn.strike) exchange(s, u.id, turn.strike, cues)
  else {
    u.face = turn.face ?? lookout(s, u, moved ? u.face : null)
    cues.push({ kind: 'face', unit: u.id, face: u.face })
    earn(u, HOLD_CHARGE, 'hold', cues)
  }
  s.turns += 1
  u.next += setupOf(s.mission, u.id).every * (turn.strike || moved ? 1 : HOLD_SOONER) * (u.hp.legs > 0 ? 1 : LAME_LATER)
  return { state: s, cues }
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
