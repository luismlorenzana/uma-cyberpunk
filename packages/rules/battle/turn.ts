import { aimedAt, at, braced, fromSide, heightAt, inside, isGuest, keyOf, present, same, setupOf, sideOf, standing, toward, unitOf, distance, wallsFor } from './board'
import { lunges, reachable, tilesOf, weaponOf } from './reach'
import { canSign, sign } from './sign'
import { blast, canSmash, charge, checkStrike, dealt, drag, exchange, linger, shock, smash } from './strike'
import { age, around, floorOf, laid, lifted, pour } from './terrain'
import { liveGround } from './ground'
import { CHARGE_MAX, DARK_FOR, DECK_REACH, FREED_SOON, HOLD_CHARGE, HOLD_SOONER, JOB_COST, LAME_LATER, LIVE_FOR, LOAD, LUNGE, MEND, OPEN_COST, RAISE_SHARE, SHELL, THOUGHT, WALL_HP } from './tuning'
import { RpgError, type BackId, type Cue, type Dir, type Job, type Mission, type Order, type State, type Tile, type Turn, type Unit } from './types'

export interface Took { state: State; cues: Cue[] }

export function begin(mission: Mission, seed: number): Took {
  const s: State = {
    mission, seed, time: 0, turns: 0, acting: null, over: null, happened: [], found: [], changed: [], used: [], live: 0, dark: 0, ground: {}, dropped: [], orders: mission.orders ?? 0,
    units: mission.units.map((u) => ({ id: u.id, x: u.at[0], z: u.at[1], face: u.face, hp: { ...u.hp }, charge: u.charge, next: u.first, kneels: false, here: !u.arrives, left: false, held: !!u.collar, pinned: false, covered: false, shells: u.back === 'launcher' ? SHELL.shots : 0, marked: 0 })),
    counts: mission.counts.map((c) => ({ id: c.id, at: c.at })),
    cover: mission.cover.map((c) => ({ id: c.id, hp: c.hp, at: c.at, ...(c.holds && { holds: c.holds }) })),
  }
  laid(mission, s)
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
  return s.units.filter((u) => !u.kneels && !u.left && !setupOf(s.mission, u.id).fixed).sort((a, b) => a.next - b.next || rank(a) - rank(b))
}

/** What's coming that isn't anybody's turn, soonest first: a big attack, the ground changing, the end of the wait. */
function coming(s: State): { kind: 'count' | 'change' | 'end'; id: string; at: number }[] {
  const { goal, changes = [] } = s.mission
  return [
    ...changes.filter((c) => !s.changed.includes(c.id)).map((c) => ({ kind: 'change' as const, id: c.id, at: c.at })),
    ...s.counts.map((c) => ({ kind: 'count' as const, id: c.id, at: c.at })),
    ...(goal.kind === 'hold' ? [{ kind: 'end' as const, id: goal.unit, at: goal.until }] : []),
  ].sort((a, b) => a.at - b.at)
}
/** A big attack goes off: on everyone in its way at once, hers or yours. */
function land(s: State, id: string, cues: Cue[]) {
  const setup = s.mission.counts.find((c) => c.id === id)!, tiles = aimedAt(s, id)
  s.counts = s.counts.filter((c) => c.id !== id)
  cues.push({ kind: 'blow', count: id, tiles })
  if (s.mission.goal.kind === 'cancel' && s.mission.goal.count === id) s.over = { won: false, why: 'count' }
  if (setup.power) for (const u of standing(s).filter((o) => tiles.some((t) => same(t, at(o))))) dealt(s, 'blow', setup.unit, u, 'core', setup.power, false, cues)
  if (!s.over) blast(s, setup.unit, tiles, setup.power ?? 0, cues)
}

/** What the Captain says, before she moves. */
function command(s: State, orders: readonly Order[], cues: Cue[]) {
  for (const o of orders) {
    if (s.orders < 1) throw new RpgError('The Captain has no Orders left.')
    if (o.kind === 'go-now') {
      const u = s.units.find((x) => x.id === o.unit)
      if (!u || !u.here || u.kneels || u.id === s.acting || sideOf(s, u.id) !== 'crew' || setupOf(s.mission, u.id).fixed) throw new RpgError('She can’t go now.')
      u.next = s.time
    } else {
      const c = s.counts.find((k) => k.id === o.count)
      if (!c) throw new RpgError('There’s nothing to hold.')
      c.at += THOUGHT
    }
    s.orders -= 1
    cues.push({ kind: 'order', order: o })
  }
}
/** How things would stand once those Orders were given, for the turn strip. */
export function ordered(before: State, orders: readonly Order[]): State {
  const s = copy(before)
  command(s, orders, [])
  return s
}
// The mission never changes, so only what does is copied.
const copy = (s: State): State => ({
  ...s, units: s.units.map((u) => ({ ...u, hp: { ...u.hp } })), counts: s.counts.map((c) => ({ ...c })), cover: s.cover.map((c) => ({ ...c })),
  happened: [...s.happened], found: [...s.found], changed: [...s.changed], used: [...s.used], dropped: [...s.dropped],
})

/** On to whoever is next, or to whatever lands first. */
function advance(s: State, cues: Cue[]) {
  if (!s.over && !standing(s).some((u) => sideOf(s, u.id) === 'crew' && !isGuest(s, u.id) && !setupOf(s.mission, u.id).fixed)) s.over = { won: false, why: 'all-down' }
  // Nobody left to stop her, and nobody coming: she's as good as home, so nobody has to walk it.
  // The same goes for something you're keeping safe.
  const { goal } = s.mission
  if (!s.over && goal.kind !== 'cancel' && !unitOf(s, goal.unit).held && !s.units.some((u) => !u.kneels && !u.left && sideOf(s, u.id) === 'foe')) s.over = { won: true }
  while (!s.over) {
    const who = order(s)[0]!, next = coming(s)[0]
    if (next && next.at <= who.next) {
      s.time = next.at
      age(s, cues)
      if (next.kind === 'end') s.over = { won: true }
      else if (next.kind === 'change') {
        s.changed.push(next.id); cues.push({ kind: 'change', change: next.id })
        const { flood, pours, shells } = s.mission.changes!.find((c) => c.id === next.id)!
        if (flood) charge(s, null, cues, () => pour(s, flood, 'water', cues))
        if (pours) charge(s, null, cues, () => pour(s, pours.tiles, pours.kind, cues))
        if (shells) {
          for (const u of standing(s).filter((o) => shells.tiles.some((t) => same(t, at(o))))) if (!s.over) dealt(s, 'blow', u.id, u, 'core', shells.power, false, cues)
          if (!s.over) blast(s, null, shells.tiles, shells.power, cues)
        }
        if (!s.over && !standing(s).some((u) => sideOf(s, u.id) === 'crew' && !isGuest(s, u.id) && !setupOf(s.mission, u.id).fixed)) s.over = { won: false, why: 'all-down' }
      }
      else land(s, next.id, cues)
      continue
    }
    s.time = who.next
    age(s, cues)
    s.acting = who.id
    cues.push({ kind: 'turn', unit: who.id })
    if (!who.here) {
      ;[who.x, who.z] = roomBy(s, who)
      who.here = true
      cues.push({ kind: 'arrive', unit: who.id, at: at(who) })
    }
    who.covered = false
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
  if (turn.sign && !canSign(before, turn.unit, step.to, turn.sign)) throw new RpgError('She can’t do that from there.')
  if (turn.job && !canJob(before, turn.unit, step.to, turn.job)) throw new RpgError('She can’t do that from there.')
  if (turn.use && !canUse(before, turn.unit, step.to, turn.use)) throw new RpgError('She can’t throw that from there.')
  if (turn.smash && !canSmash(before, turn.unit, step.to, turn.smash)) throw new RpgError('She can’t reach that from there.')
  const s = copy(before)
  const u = unitOf(s, turn.unit), cues: Cue[] = [], moved = step.path.length > 1
  if (turn.orders) command(s, turn.orders, cues)
  if (moved) {
    ;[u.x, u.z] = step.to
    u.face = toward(step.path.at(-2)!, step.to)
    cues.push({ kind: 'move', unit: u.id, path: step.path, ...(lunge && { lunge }) })
    arrive(s, u, cues)
    shock(s, u.id, u, step.path.slice(1), cues)
  }
  if (s.over) return { state: s, cues }
  // The water put her down, or she had enough of it and left.
  if (u.kneels || !u.here) { s.turns += 1; return { state: s, cues } }
  if (turn.strike) exchange(s, u.id, turn.strike, cues)
  else if (turn.open) open(s, u, unitOf(s, turn.open), cues)
  else if (turn.use) use(s, u, turn.use, cues)
  else if (turn.job) work(s, u, turn.job, cues)
  else if (turn.sign) sign(s, u, turn.sign, cues)
  else if (turn.smash) smash(s, u, turn.smash, cues)
  else {
    // Winding up a shot, she keeps her eyes on what she's aiming at.
    if (!braced(s, u.id)) u.face = turn.face ?? lookout(s, u, moved ? u.face : null)
    cues.push({ kind: 'face', unit: u.id, face: u.face })
    if (!setupOf(s.mission, u.id).collar) earn(u, HOLD_CHARGE, 'hold', cues)
  }
  linger(s, u, cues)
  s.turns += 1
  u.pinned = false
  u.next += setupOf(s.mission, u.id).every * (turn.strike || turn.open || turn.use || turn.job || turn.sign || turn.smash || moved ? 1 : HOLD_SOONER) * (u.hp.legs > 0 ? 1 : LAME_LATER)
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
/** Whether she could throw that switch from `where`: beside it, with the Charge, and with something for it to do. */
export function canUse(s: State, unit: string, where: Tile, what: string): boolean {
  const w = s.mission.switches?.find((k) => k.id === what)
  return !!w && !s.used.includes(w.id) && (sideOf(s, unit) === 'crew' || !!w.anyone) && !isGuest(s, unit) && unitOf(s, unit).charge >= w.cost && (setupOf(s.mission, unit).back === 'deck' ? distance(where, w.at) <= DECK_REACH : distance(where, w.at) === 1 && Math.abs(heightAt(s.mission, where) - heightAt(s.mission, w.at)) <= 1)
    // A cable with nothing to run through does nothing.
    && (w.does !== 'live' || liveGround(s.ground, { ...floorOf(s), cables: [w.at] }).length > 1)
}
function use(s: State, u: Unit, what: string, cues: Cue[]) {
  const w = s.mission.switches!.find((k) => k.id === what)!
  u.face = toward(at(u), w.at)
  cues.push({ kind: 'face', unit: u.id, face: u.face })
  if (w.cost) { u.charge -= w.cost; cues.push({ kind: 'charge', unit: u.id, now: u.charge, why: 'spent' }) }
  cues.push({ kind: 'use', unit: u.id, what })
  const tiles = w.tiles ?? []
  charge(s, u.id, cues, () => {
    s.used.push(w.id)
    if (w.does === 'live') { s.live = s.time + LIVE_FOR; pour(s, [], 'water', cues) }
    if (w.does === 'lift') s.mission = lifted(s.mission, tiles, w.to!)
    if (w.does === 'dark') s.dark = s.time + DARK_FOR
  })
  if (w.does === 'airlock') drag(s, u.id, tiles, cues)
  if (w.does !== 'drop') return
  for (const o of standing(s).filter((x) => !setupOf(s.mission, x.id).fixed && tiles.some((t) => same(t, at(x))))) if (!s.over) dealt(s, 'ground', u.id, o, 'core', LOAD, false, cues)
  // It stays where it fell, wherever there's nobody left standing under it.
  s.dropped.push(...tiles.filter((t) => !present(s).some((o) => same(at(o), t))))
}
/** The tiles a shell covers: where it lands, and the four beside it. */
export const shellTiles = around
const JOBS = { bulwark: ['wall'], thruster: [], launcher: ['shell'], deck: ['jam'], med: ['mend', 'raise'] } as const satisfies Record<BackId, readonly Job['kind'][]>
/** The jobs the unit on her back can do. */
export const jobsOf = (s: State, id: string): readonly Job['kind'][] => { const { back } = setupOf(s.mission, id); return back ? JOBS[back] : [] }
/** Whether she could do that job from `where`. */
export function canJob(s: State, id: string, where: Tile, job: Job): boolean {
  const me = unitOf(s, id)
  if (!jobsOf(s, id).includes(job.kind) || me.charge < JOB_COST[job.kind]) return false
  if (job.kind === 'wall') return inside(s.mission, job.at) && distance(where, job.at) === 1 && !wallsFor(s, id).has(keyOf(...job.at)) && !present(s).some((o) => o.id !== id && same(at(o), job.at))
  if (job.kind === 'shell') { const d = distance(where, job.at); return me.shells > 0 && inside(s.mission, job.at) && d >= SHELL.range[0] && d <= SHELL.range[1] }
  const t = s.units.find((o) => o.id === job.unit)
  if (!t || !t.here || setupOf(s.mission, t.id).fixed) return false
  if (job.kind === 'jam') return !t.kneels && sideOf(s, t.id) !== sideOf(s, id) && !t.held && t.charge > 0 && distance(where, at(t)) <= DECK_REACH
  const near = t.id === id || distance(where, at(t)) === 1
  if (!near || sideOf(s, t.id) !== sideOf(s, id)) return false
  return job.kind === 'raise' ? t.kneels : !t.kneels && t.hp[job.part] < setupOf(s.mission, t.id).hp[job.part]
}
function work(s: State, u: Unit, job: Job, cues: Cue[]) {
  u.charge -= JOB_COST[job.kind]
  const to = 'at' in job ? job.at : at(unitOf(s, job.unit))
  if (!same(to, at(u))) { u.face = toward(at(u), to); cues.push({ kind: 'face', unit: u.id, face: u.face }) }
  cues.push({ kind: 'charge', unit: u.id, now: u.charge, why: 'spent' }, { kind: 'job', unit: u.id, job })
  if (job.kind === 'wall') { s.cover.push({ id: `wall-${s.turns}`, hp: WALL_HP, at: job.at }); return }
  if (job.kind === 'shell') {
    u.shells -= 1
    const under = shellTiles(s, job.at)
    for (const o of standing(s).filter((x) => under.some((t) => same(t, at(x))))) for (const part of ['legs', 'core'] as const) if (!s.over && !o.kneels && o.here && o.hp[part] > 0 && !(part === 'core' && o.held)) dealt(s, 'shell', u.id, o, part, SHELL.power, false, cues)
    if (!s.over) blast(s, u.id, under, SHELL.power, cues)
    return
  }
  const t = unitOf(s, job.unit)
  if (job.kind === 'jam') { t.charge = 0; cues.push({ kind: 'charge', unit: t.id, now: 0, why: 'spilled' }); return }
  const most = setupOf(s.mission, t.id).hp
  if (job.kind === 'raise') {
    t.kneels = false; t.hp.core = Math.ceil(most.core * RAISE_SHARE); t.charge = 0; t.next = s.time + setupOf(s.mission, t.id).every
    s.happened.push({ kind: 'raised', by: u.id, whom: t.id })
    cues.push({ kind: 'rise', unit: t.id })
    return
  }
  const was = t.hp[job.part]
  t.hp[job.part] = Math.min(most[job.part], was + MEND)
  cues.push({ kind: 'mend', unit: t.id, part: job.part, was, now: t.hp[job.part] })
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

export interface Upcoming { kind: 'unit' | 'count' | 'change' | 'end'; id: string; at: number }
/** The strip across the top: the next turns, with the big attacks between them. `after` shows it as a turn would leave it. */
export function upcoming(s: State, n: number): Upcoming[] {
  const clocks = order(s).map((u) => ({ id: u.id, at: u.next, every: setupOf(s.mission, u.id).every * (u.hp.legs > 0 ? 1 : LAME_LATER) }))
  const out: Upcoming[] = []
  const events = coming(s)
  while (out.length < n && clocks.length) {
    // `order` broke the ties, and a stable pick keeps them.
    const next = clocks.reduce((a, b) => (b.at < a.at ? b : a))
    if (events[0] && events[0].at <= next.at) {
      const c = events.shift()!
      out.push(c)
      if (c.kind === 'end' || (s.mission.goal.kind === 'cancel' && s.mission.goal.count === c.id)) break
      continue
    }
    out.push({ kind: 'unit', id: next.id, at: next.at })
    next.at += next.every
  }
  return out
}
