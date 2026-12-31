import { solid, aimedAt, at, atPar, behind, braced, fromSide, goalUnit, heightAt, inside, isGuest, keyOf, present, same, setupOf, sideOf, standing, toward, unitOf, distance, wallsFor } from './board'
import { armedWith, isGun, lunges, reachable, tilesOf, watchTiles, weaponOf } from './reach'
import { inSight, inVoice, opens, shutWaiting, wayOf } from './foes'
import { does, PATIENT, ROLL } from './sheet'
import { handsOf, has, skillsOf, within, type Skill } from './skills'
import { canSign, sign } from './sign'
import { blast, canSmash, charge, checkStrike, dealt, drag, exchange, hit, linger, push, shieldArm, shock, smash } from './strike'
import { age, around, floorOf, laid, lifted, pour, smokeBetween } from './terrain'
import { liveGround } from './ground'
import { AFTER_MOVE, BAY, CARRIED_SHARE, CHARGE_MAX, COVER_HP, DARK_FOR, DECK_REACH, DROP_COST, DROP_REACH, FAST, FREED_SOON, HOLD_CHARGE, HOLD_SOONER, JOB_COST, LAME_LATER, LIVE_FOR, LOAD, LOCK_COST, LUNGE, MEND, OPEN_COST, ORBIT, OUT_AFTER, PUSH, QUIET_FOR, RAISE_SHARE, SHELL, THOUGHT, WALL_HP } from './tuning'
import { PARTS, RpgError, type Cue, type Dir, type Job, type Mission, type Order, type Part, type State, type SwitchSetup, type Tile, type Turn, type Unit } from './types'

export interface Took { state: State; cues: Cue[] }

export function begin(mission: Mission, seed: number): Took {
  const s: State = {
    mission, seed, time: 0, turns: 0, acting: null, over: null, happened: [], found: [], changed: [], used: [], live: 0, dark: mission.dark ?? 0, ground: {}, dropped: [], orders: mission.orders ?? 0, quiet: null, duel: null, sealed: [], worked: 0,
    units: mission.units.map((u) => ({ id: u.id, x: u.at[0], z: u.at[1], face: u.face, hp: { ...u.hp, ...Object.fromEntries((u.worn ?? []).map((p) => [p, Math.ceil(u.hp[p] * CARRIED_SHARE)])) }, charge: u.charge, next: u.first, kneels: false, here: !u.arrives, left: false, held: !!u.collar, pinned: false, covered: false, shells: u.back === 'launcher' ? SHELL.shots : 0, marked: 0, bared: 0, begun: false, still: true, knelt: null, resonant: false, hidden: u.way === 'unseen' || !!u.aloft, fast: false, beat: false, broken: [], plunge: 0, locked: null, taken: null, watching: null, once: [] })),
    counts: mission.counts.map((c) => ({ id: c.id, at: c.at })),
    cover: mission.cover.map((c) => ({ id: c.id, hp: c.holds ? c.hp ?? COVER_HP[mission.mark ?? 1] : COVER_HP[mission.mark ?? 1], at: c.at, ...(c.holds && { holds: c.holds }) })),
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
  const rank = (u: Unit) => s.mission.units.findIndex((x) => x.id === u.id) + (sideOf(s, u.id) === 'crew' ? 0 : 1000) - (!u.begun && does(s, u.id, 'first-in') ? 5000 : 0)
  return s.units.filter((u) => !u.kneels && !u.left && !setupOf(s.mission, u.id).fixed).sort((a, b) => a.next - b.next || rank(a) - rank(b))
}

/** What's coming that isn't anybody's turn, soonest first: a big attack, the ground changing, the end of the wait. */
function coming(s: State): { kind: 'count' | 'change' | 'end'; id: string; at: number }[] {
  const { goal, changes = [] } = s.mission
  return [
    ...changes.filter((c) => !s.changed.includes(c.id)).map((c) => ({ kind: 'change' as const, id: c.id, at: c.at })),
    ...s.counts.map((c) => ({ kind: 'count' as const, id: c.id, at: c.at })),
    ...(goal.kind === 'hold' ? [{ kind: 'end' as const, id: goal.unit, at: goal.until }] : 'by' in goal && goal.by ? [{ kind: 'end' as const, id: 'unit' in goal ? goal.unit : 'end', at: goal.by }] : []),
  ].sort((a, b) => a.at - b.at)
}
/** A big attack goes off: on everyone in its way at once, hers or yours. */
function land(s: State, id: string, cues: Cue[]) {
  const setup = s.mission.counts.find((c) => c.id === id)!, tiles = aimedAt(s, id)
  s.counts = s.counts.filter((c) => c.id !== id)
  cues.push({ kind: 'blow', count: id, tiles })
  if (s.mission.goal.kind === 'cancel' && s.mission.goal.count === id) s.over = { won: false, why: 'count' }
  // One that follows somebody around is aimed by whoever sent it, so she's never under it herself. A Lieutenant's never comes down on
  // the Herald she's back beside (docs/foes.md).
  const spared = (o: Unit) => (setup.on && o.id === setup.unit) || (setupOf(s.mission, setup.unit).tier === 'lieutenant' && setupOf(s.mission, o.id).tier === 'herald' && sideOf(s, o.id) === sideOf(s, setup.unit))
  if (setup.power) for (const u of standing(s).filter((o) => !spared(o) && tiles.some((t) => same(t, at(o))))) dealt(s, 'blow', setup.unit, u, 'core', setup.power, false, cues)
  if (!s.over) blast(s, setup.unit, tiles, setup.power ?? 0, cues)
}

const VOICE: readonly Order['kind'][] = ['go-now', 'hold-that-thought', 'call-her-name']
/** The nine tiles a strike from orbit marks. */
export const orbitTiles = (s: State, [x, z]: Tile): Tile[] => [-1, 0, 1].flatMap((dz) => [-1, 0, 1].map((dx): Tile => [x + dx, z + dz])).filter((t) => inside(s.mission, t))
const clear = (s: State, t: Tile) => inside(s.mission, t) && !solid(s).some((k) => same(k, t)) && !s.cover.some((c) => same(c.at, t)) && !present(s).some((u) => same(at(u), t))
/** Why the Captain can't say that now, or null. */
export function cantSay(s: State, o: Order): string | null {
  if (s.orders < 1) return 'The Captain has no Orders left.'
  if (!VOICE.includes(o.kind) && !s.mission.calls?.includes(o.kind)) return 'There’s nobody aboard to do that yet.'
  if (o.kind === 'hold-that-thought') return s.counts.some((k) => k.id === o.count) ? null : 'There’s nothing to hold.'
  if (o.kind === 'strike-from-orbit') return inside(s.mission, o.at) ? null : 'That’s off the map.'
  if (o.kind === 'drop-a-wall') {
    const [a, b, c] = o.tiles, row = o.tiles.length === 3 && [0, 1].some((k) => a![k] === b![k] && b![k] === c![k] && Math.abs(a![1 - k]! - b![1 - k]!) === 1 && b![1 - k]! - a![1 - k]! === c![1 - k]! - b![1 - k]!)
    return row && o.tiles.every((t) => clear(s, t)) ? null : 'It needs three clear tiles in a row.'
  }
  const u = s.units.find((x) => x.id === o.unit), yours = !!u && u.here && sideOf(s, u.id) === 'crew' && !setupOf(s.mission, u.id).fixed
  if (o.kind === 'pull-her-out') return yours && u.kneels ? null : 'She doesn’t need pulling out.'
  if (!yours || u.kneels || u.id === s.acting) return 'She can’t go now.'
  return o.kind === 'go-now' || (setupOf(s.mission, u.id).perks?.trueLove && !u.once.includes('trueLove')) ? null : 'Her name isn’t yours to call today.'
}
/** Stands somebody up at a quarter of her Core. */
function stand(s: State, t: Unit, cues: Cue[]) {
  const setup = setupOf(s.mission, t.id)
  t.kneels = false; t.knelt = null; t.hp.core = Math.ceil(setup.hp.core * RAISE_SHARE); t.charge = 0; t.next = s.time + setup.every
  cues.push({ kind: 'rise', unit: t.id })
}
/** What the Captain says, before she moves. */
function command(s: State, orders: readonly Order[], cues: Cue[]) {
  for (const o of orders) {
    const why = cantSay(s, o)
    if (why) throw new RpgError(why)
    s.orders -= 1
    cues.push({ kind: 'order', order: o })
    if (o.kind === 'go-now') unitOf(s, o.unit).next = s.time
    else if (o.kind === 'hold-that-thought') s.counts.find((k) => k.id === o.count)!.at += THOUGHT
    // It's on the strip from now, like anything else that's coming down.
    else if (o.kind === 'strike-from-orbit') s.mission = { ...s.mission, changes: [...(s.mission.changes ?? []), { id: `orbit-${s.orders}`, at: s.time + ORBIT.after, shells: { tiles: orbitTiles(s, o.at), power: atPar(s, ORBIT.power) } }] }
    else if (o.kind === 'drop-a-wall') for (const [i, t] of o.tiles.entries()) { const id = `drop-${s.orders}-${i}`; s.cover.push({ id, hp: atPar(s, WALL_HP), at: t }); cues.push({ kind: 'walled', cover: id, at: t }) }
    else if (o.kind === 'pull-her-out') {
      const t = unitOf(s, o.unit), was = at(t)
      ;[t.x, t.z] = (s.mission.landing ?? [setupOf(s.mission, t.id).at])[0]!
      t.here = false
      const to = roomBy(s, t)
      ;[t.x, t.z] = to; t.here = true
      cues.push({ kind: 'move', unit: t.id, path: [was, to], leap: true })
      stand(s, t, cues)
    } else {
      const u = unitOf(s, o.unit)
      u.next = s.time; u.charge = CHARGE_MAX; u.resonant = true; u.once.push('trueLove')
      s.happened.push({ kind: 'resonance', by: u.id })
      cues.push({ kind: 'resonance', unit: u.id }, { kind: 'charge', unit: u.id, now: u.charge, why: 'given' })
    }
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
  ...s, units: s.units.map((u) => ({ ...u, hp: { ...u.hp }, once: [...u.once], broken: [...u.broken] })), counts: s.counts.map((c) => ({ ...c })), cover: s.cover.map((c) => ({ ...c })),
  happened: [...s.happened], found: [...s.found], changed: [...s.changed], used: [...s.used], dropped: [...s.dropped], sealed: [...s.sealed],
})

/** Whoever's been down two rounds is lifted out, and she's at dinner. */
function lift(s: State, cues: Cue[]) {
  for (const u of s.units) if (u.kneels && u.here && u.knelt !== null && s.time >= u.knelt + OUT_AFTER && sideOf(s, u.id) === 'crew' && !setupOf(s.mission, u.id).fixed) { u.here = false; cues.push({ kind: 'lifted', unit: u.id }) }
}
/** Any of yours still on her feet. A guest, a gate and a borrowed machine don't count. */
const isSeat = (s: State, id: string) => { const setup = setupOf(s.mission, id); return setup.side === 'crew' && !setup.fixed }
const anyUp = (s: State) => standing(s).some((u) => sideOf(s, u.id) === 'crew' && !u.taken && !isGuest(s, u.id) && !setupOf(s.mission, u.id).fixed)
/** A place is taken when one of yours who came to fight is on it, and nobody of theirs who can move is beside her. */
export function reached(s: State): boolean {
  const { goal } = s.mission
  if (goal.kind !== 'reach') return false
  return standing(s).some((u) => isSeat(s, u.id) && !isGuest(s, u.id) && sideOf(s, u.id) === 'crew' && goal.tiles.some((t) => same(t, at(u)))
    && !standing(s).some((o) => sideOf(s, o.id) === 'foe' && !setupOf(s.mission, o.id).fixed && distance(at(o), at(u)) === 1))
}
/** On to whoever is next, or to whatever lands first. */
function advance(s: State, cues: Cue[]) {
  if (!s.over && !anyUp(s)) s.over = { won: false, why: 'all-down' }
  // Nobody left to stop her, and nobody coming: she's as good as home, so nobody has to walk it.
  // The same goes for something you're keeping safe.
  const { goal } = s.mission, kept = goalUnit(s.mission)
  if (!s.over && reached(s)) s.over = { won: true }
  if (!s.over && goal.kind !== 'cancel' && goal.kind !== 'beat' && !(kept && unitOf(s, kept).held) && !s.units.some((u) => !u.kneels && !u.left && (sideOf(s, u.id) === 'foe' || u.taken === 'turn'))) s.over = { won: true }
  while (!s.over) {
    const who = order(s)[0]!, next = coming(s)[0]
    if (next && next.at <= who.next) {
      // An arm that's locked can't fire. It waits for its owner's turn.
      const count = next.kind === 'count' ? s.mission.counts.find((c) => c.id === next.id)! : null, owner = count && unitOf(s, count.unit)
      if (owner?.locked && owner.locked === count!.part) { s.counts.find((c) => c.id === next.id)!.at = owner.next + 1; continue }
      s.time = next.at
      age(s, cues)
      lift(s, cues)
      // Holding, the count running out is the win. For anything else it's too late.
      if (next.kind === 'end') s.over = s.mission.goal.kind === 'hold' ? { won: true } : { won: false, why: 'count' }
      else if (next.kind === 'change') {
        s.changed.push(next.id); cues.push({ kind: 'change', change: next.id })
        const { flood, pours, shells } = s.mission.changes!.find((c) => c.id === next.id)!
        if (flood) charge(s, null, cues, () => pour(s, flood, 'water', cues))
        if (pours) charge(s, null, cues, () => pour(s, pours.tiles, pours.kind, cues))
        if (shells) {
          for (const u of standing(s).filter((o) => shells.tiles.some((t) => same(t, at(o))))) if (!s.over) dealt(s, 'blow', u.id, u, 'core', shells.power, false, cues)
          if (!s.over) blast(s, null, shells.tiles, shells.power, cues)
        }
        if (!s.over && !anyUp(s)) s.over = { won: false, why: 'all-down' }
      }
      else land(s, next.id, cues)
      continue
    }
    s.time = who.next
    age(s, cues)
    lift(s, cues)
    s.acting = who.id
    cues.push({ kind: 'turn', unit: who.id })
    if (!who.here) {
      ;[who.x, who.z] = roomBy(s, who)
      who.here = true
      cues.push({ kind: 'arrive', unit: who.id, at: at(who) })
    }
    who.covered = false
    who.locked = who.watching = null
    // A freed woman isn't fighting, and a held one isn't choosing: neither earns Charge.
    // A machine never holds any.
    if (!setupOf(s.mission, who.id).collar && !setupOf(s.mission, who.id).machine) earn(who, inVoice(s, who) ? 2 : 1, 'turn', cues)
    opens(s, who, cues)
    return
  }
  s.acting = null
  if (s.over!.won) { const up = standing(s).filter((u) => isSeat(s, u.id)); if (up.length === 1 && s.units.filter((u) => isSeat(s, u.id)).length > 1) s.happened.push({ kind: 'last-standing', by: up[0]!.id }) }
  cues.push({ kind: 'over', ending: s.over! })
}

/** Where somebody arriving can stand: her own tile, or the nearest one free on the same level. */
function roomBy(s: State, u: Unit): Tile {
  const walls = wallsFor(s, u.id), taken = new Set(present(s).map((o) => keyOf(o.x, o.z))), level = heightAt(s.mission, at(u))
  return tilesOf(s).filter((t) => !walls.has(keyOf(...t)) && !taken.has(keyOf(...t)) && heightAt(s.mission, t) === level).sort((a, b) => distance(a, at(u)) - distance(b, at(u)))[0]!
}

function earn(u: Unit, n: number, why: 'turn' | 'hold' | 'given', cues: Cue[]) {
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

/** Where she'd come down behind somebody, or null: a free tile, near enough, and nothing hiding who's there. */
export function dropTo(s: State, id: string, whom: string): Tile | null {
  const u = unitOf(s, id), t = s.units.find((x) => x.id === whom)
  if (!t || !t.here || t.kneels || t.held || sideOf(s, whom) === sideOf(s, id) || !inSight(t, at(u)) || setupOf(s.mission, whom).fixed || !has(s, id, 'drop-in') || u.charge < DROP_COST || u.pinned || u.hp.legs <= 0) return null
  const to = behind(t)
  return within(at(u), at(t), DROP_REACH) && inside(s.mission, to) && !wallsFor(s, id).has(keyOf(...to)) && !present(s).some((o) => o.id !== id && same(at(o), to)) && !smokeBetween(s, at(u), at(t)) ? to : null
}
/** The state as it is once she's come down there, for working out what she can do from it. */
export function dropped(before: State, id: string, whom: string): State | null {
  const to = dropTo(before, id, whom)
  if (!to) return null
  const s = copy(before), u = unitOf(s, id)
  u.charge -= DROP_COST
  ;[u.x, u.z] = to
  return s
}
/** Takes her along that path. Whoever's watching a tile on the way shoots once, as she gets to it. False if that stopped her. */
function walk(s: State, u: Unit, path: readonly Tile[], how: { lunge?: number; leap?: true }, cues: Cue[]): boolean {
  let from = 0
  const go = (to: number) => {
    ;[u.x, u.z] = path[to]!
    u.face = toward(path[to - 1]!, path[to]!)
    cues.push({ kind: 'move', unit: u.id, path: path.slice(from, to + 1), ...how })
    from = to
  }
  for (let i = 1; i < path.length; i += 1) {
    const eyes = standing(s).find((w) => w.watching && sideOf(s, w.id) !== sideOf(s, u.id) && inSight(u, at(w), path[i]!) && watchTiles(s, w.id).some((t) => same(t, path[i]!)))
    if (!eyes) continue
    go(i)
    eyes.watching = null
    hit(s, 'watch', eyes.id, armedWith(s, eyes.id).find((arm) => isGun(weaponOf(s, eyes.id, arm)!))!, u.id, undefined, cues)
    if (s.over || u.kneels || !u.here) return false
  }
  if (from < path.length - 1) go(path.length - 1)
  // A straight run of two or more, and where she's been is frozen.
  if (wayOf(s, u.id) === 'freeze' && path.length > 2 && (path.every((t) => t[0] === path[0]![0]) || path.every((t) => t[1] === path[0]![1]))) pour(s, path.slice(0, -1), 'ice', cues)
  u.plunge = Math.max(0, heightAt(s.mission, path[0]!) - heightAt(s.mission, path.at(-1)!))
  arrive(s, u, cues)
  shock(s, u.id, u, path.slice(1), cues)
  return !s.over && !u.kneels && u.here
}
/** Whether what she's done lets her go on: a break, for somebody who moves after one, or a Mend. */
const goesOn = (s: State, turn: Turn, cues: readonly Cue[]) => (has(s, turn.unit, 'after-break') && !!turn.strike && cues.some((c) => c.kind === 'break' && sideOf(s, c.target) !== sideOf(s, turn.unit)))
  || (has(s, turn.unit, 'after-mend') && turn.job?.kind === 'mend')

/** Whether she can still do what she set out to, from where she's got to. */
function still(s: State, u: Unit, turn: Turn): boolean {
  const where = at(u)
  if (turn.strike) { try { checkStrike(s, u.id, where, turn.strike); return true } catch { return false } }
  return !!((turn.open && canOpen(s, u.id, where, turn.open)) || (turn.sign && canSign(s, u.id, where, turn.sign)) || (turn.job && canJob(s, u.id, where, turn.job)) || (turn.use && canUse(s, u.id, where, turn.use)) || (turn.smash && canSmash(s, u.id, where, turn.smash)))
}

/** One search of the board for all the forecasts on the current turn. A drop changes
 * where she starts, so it still gets its own path. */
export function previews(before: State) {
  const paths = reachable(before, before.acting!)
  return (turn: Turn) => applyTurn(before, turn, paths)
}

/** Her move, her strike and everything it sets off, before the clock moves on. The forecast stops here. */
export function take(before: State, turn: Turn): Took {
  return applyTurn(before, turn)
}

function applyTurn(before: State, turn: Turn, paths?: ReturnType<typeof reachable>): Took {
  if (before.over || before.acting !== turn.unit) throw new RpgError('It isn’t her turn.')
  // Somebody who drops in is there before she does anything else.
  const from = turn.drop ? dropped(before, turn.unit, turn.drop) : before
  if (!from || (turn.drop && !same(at(unitOf(from, turn.unit)), turn.to))) throw new RpgError('She can’t land there.')
  const me = unitOf(from, turn.unit), start = at(unitOf(before, turn.unit))
  let step = turn.drop ? { to: turn.to, path: [start, turn.to] } : (paths ?? reachable(from, turn.unit)).find((p) => same(p.to, turn.to)), lunge = 0
  if (!step && turn.strike?.charged && me.charge > 0 && weaponOf(from, turn.unit, turn.strike.arm)?.charged === 'lunge') {
    step = lunges(from, turn.unit).find((p) => same(p.to, turn.to))
    lunge = LUNGE
  }
  if (!step) throw new RpgError('She can’t get there.')
  if (turn.strike) checkStrike(from, turn.unit, step.to, turn.strike)
  if (turn.open && !canOpen(from, turn.unit, step.to, turn.open)) throw new RpgError('The Collar opens from behind her, for two Charge.')
  if (turn.sign && !canSign(from, turn.unit, step.to, turn.sign)) throw new RpgError('She can’t do that from there.')
  if (turn.job && !canJob(from, turn.unit, step.to, turn.job)) throw new RpgError('She can’t do that from there.')
  if (turn.use && !canUse(from, turn.unit, step.to, turn.use)) throw new RpgError('She can’t throw that from there.')
  if (turn.smash && !canSmash(from, turn.unit, step.to, turn.smash)) throw new RpgError('She can’t reach that from there.')
  const s = copy(before)
  const u = unitOf(s, turn.unit), cues: Cue[] = [], acts = !!(turn.strike || turn.open || turn.use || turn.job || turn.sign || turn.smash)
  let moved = step.path.length > 1
  if (turn.orders) {
    command(s, turn.orders, cues)
    // A wall the Captain's just put down is there before she moves.
    const walls = turn.orders.some((o) => o.kind === 'drop-a-wall') ? wallsFor(s, u.id) : null
    if (walls && step.path.slice(1).some((t) => walls.has(keyOf(...t)))) throw new RpgError('There’s a wall in her way now.')
  }
  if (turn.drop) { u.charge -= DROP_COST; cues.push({ kind: 'charge', unit: u.id, now: u.charge, why: 'spent' }) }
  const up = !moved || walk(s, u, step.path, { ...(lunge && { lunge }), ...(turn.drop && { leap: true as const }) }, cues)
  if (s.over) return { state: s, cues }
  // Something on the way put her down, or she had enough of it and left.
  if (!up) { s.turns += 1; return { state: s, cues } }
  // A shot on the way can take the arm she was going to use, or spill the Charge. Then all she's done is walk.
  if (acts && cues.some((c) => c.kind === 'hit' && c.target === u.id) && !still(s, u, turn)) { u.face = lookout(s, u, u.face); cues.push({ kind: 'face', unit: u.id, face: u.face }) }
  else if (turn.strike) exchange(s, u.id, turn.strike, cues)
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
  if (turn.then && !s.over && !u.kneels) {
    const on = goesOn(s, turn, cues) ? reachable(s, u.id, AFTER_MOVE).find((p) => same(p.to, turn.then!)) : undefined
    if (!on) throw new RpgError('She can’t go on from there.')
    if (on.path.length > 1 && walk(s, u, on.path, {}, cues)) { moved = true; u.face = turn.face ?? lookout(s, u, u.face); cues.push({ kind: 'face', unit: u.id, face: u.face }) }
  }
  linger(s, u, cues)
  bay(s, u, cues)
  shutWaiting(s, cues)
  if (turn.next) pickNext(s, u, turn.next, cues)
  s.turns += 1
  u.pinned = false
  u.still = !moved
  if (wayOf(s, u.id) === 'unseen' && !u.hidden && !u.taken && !turn.strike && !u.kneels) { u.hidden = true; cues.push({ kind: 'hides', unit: u.id }) }
  u.begun = true
  u.plunge = 0
  u.resonant = false
  if (u.taken === 'turn') u.taken = null
  u.next += setupOf(s.mission, u.id).every * (acts || moved ? 1 : does(s, u.id, 'patient') ? PATIENT : HOLD_SOONER) * (u.hp.legs > 0 ? 1 : LAME_LATER) * (u.fast ? FAST : 1)
  if (does(s, u.id, 'on-a-roll') && cues.some((c) => c.kind === 'break' && sideOf(s, c.target) !== sideOf(s, u.id))) u.next -= ROLL
  return { state: s, cues }
}
/** The tiles she could go on to after that turn, or none if it doesn't let her. */
export function afterwards(s: State, turn: Turn): readonly { to: Tile; path: readonly Tile[] }[] {
  const { then: _, ...plain } = turn, { state, cues } = take(s, plain), u = unitOf(state, turn.unit)
  return !state.over && !u.kneels && u.here && goesOn(state, plain, cues) ? reachable(state, turn.unit, AFTER_MOVE) : []
}

/** “Your turn”: once a mission she picks who goes after her, wherever that woman was on the strip. */
export const canPick = (s: State, id: string, whom: string): boolean => {
  const t = s.units.find((u) => u.id === whom)
  return !!setupOf(s.mission, id).perks?.trusted && !unitOf(s, id).once.includes('trusted') && !!t && t.here && !t.kneels && whom !== id && isSeat(s, whom)
}
function pickNext(s: State, u: Unit, whom: string, cues: Cue[]) {
  if (s.over) return
  if (!canPick(s, u.id, whom)) throw new RpgError('She can’t pick her.')
  u.once.push('trusted')
  unitOf(s, whom).next = s.time
  cues.push({ kind: 'picked', unit: u.id, whom })
}
/** Mends one part, up to what it takes when it's whole. */
function mend(s: State, t: Unit, part: Part, by: number, cues: Cue[]) {
  const was = t.hp[part]
  t.hp[part] = Math.min(setupOf(s.mission, t.id).hp[part], was + by)
  cues.push({ kind: 'mend', unit: t.id, part, was, now: t.hp[part] })
}
/** Whoever ends her turn beside a field bay has her worst part seen to. */
function bay(s: State, u: Unit, cues: Cue[]) {
  if (s.over || u.kneels || !u.here || setupOf(s.mission, u.id).fixed) return
  if (!standing(s).some((m) => m.id !== u.id && sideOf(s, m.id) === sideOf(s, u.id) && has(s, m.id, 'field-bay') && distance(at(m), at(u)) === 1)) return
  const most = setupOf(s.mission, u.id).hp, worst = PARTS.filter((p) => u.hp[p] < most[p]).sort((a, b) => u.hp[a] / most[a] - u.hp[b] / most[b])[0]
  if (worst) mend(s, u, worst, atPar(s, BAY), cues)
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
/** Some people never pay for a door. */
export const switchCost = (s: State, unit: string, w: SwitchSetup): number => ((w.does === 'door' || w.does === 'lift') && does(s, unit, 'knows-the-door') ? 0 : w.cost)
/** Whether she could throw that switch from `where`: beside it, with the Charge, and with something for it to do. */
export function canUse(s: State, unit: string, where: Tile, what: string): boolean {
  const w = s.mission.switches?.find((k) => k.id === what)
  const beside = !!w && distance(where, w.at) === 1 && Math.abs(heightAt(s.mission, where) - heightAt(s.mission, w.at)) <= 1
  // The terminal a hack needs is worked by a Deck, standing at it (docs/operations.md).
  if (w?.does === 'hack') return beside && sideOf(s, unit) === 'crew' && has(s, unit, 'jam') && !isGuest(s, unit) && unitOf(s, unit).charge >= w.cost && s.mission.goal.kind === 'hack' && s.mission.goal.terminal === w.id
  return !!w && !s.used.includes(w.id) && (sideOf(s, unit) === 'crew' || !!w.anyone) && !isGuest(s, unit) && unitOf(s, unit).charge >= switchCost(s, unit, w) && (distance(where, w.at) <= (has(s, unit, 'jam') ? handsOf(s, unit, DECK_REACH) : 0) || beside)
    // A cable with nothing to run through does nothing.
    && (w.does !== 'live' || liveGround(s.ground, { ...floorOf(s), cables: [w.at] }).length > 1)
}
function use(s: State, u: Unit, what: string, cues: Cue[]) {
  const w = s.mission.switches!.find((k) => k.id === what)!
  u.face = toward(at(u), w.at)
  cues.push({ kind: 'face', unit: u.id, face: u.face })
  const cost = switchCost(s, u.id, w)
  if (cost) { u.charge -= cost; cues.push({ kind: 'charge', unit: u.id, now: u.charge, why: 'spent' }) }
  cues.push({ kind: 'use', unit: u.id, what })
  if (w.does === 'hack') {
    s.worked += 1
    if (s.mission.goal.kind === 'hack' && s.worked >= s.mission.goal.needs) { s.used.push(w.id); s.over = { won: true } }
    return
  }
  const tiles = w.tiles ?? []
  charge(s, u.id, cues, () => {
    s.used.push(w.id)
    if (w.does === 'live') { s.live = s.time + LIVE_FOR; pour(s, [], 'water', cues) }
    if (w.does === 'lift') s.mission = lifted(s.mission, tiles, w.to!)
    if (w.does === 'dark') s.dark = s.time + DARK_FOR
  })
  if (w.does === 'airlock') drag(s, u.id, tiles, cues)
  if (w.does !== 'drop') return
  for (const o of standing(s).filter((x) => !setupOf(s.mission, x.id).fixed && tiles.some((t) => same(t, at(x))))) if (!s.over) dealt(s, 'ground', u.id, o, 'core', atPar(s, LOAD), false, cues)
  // It stays where it fell, wherever there's nobody left standing under it.
  s.dropped.push(...tiles.filter((t) => !present(s).some((o) => same(at(o), t))))
}
/** The tiles a shell covers: where it lands, and the four beside it. */
export const shellTiles = around
const JOBS: Readonly<Partial<Record<Skill, Job['kind']>>> = { wall: 'wall', watch: 'watch', jam: 'jam', lock: 'lock', 'take-over': 'take-over', blackout: 'blackout', mend: 'mend', raise: 'raise', bash: 'bash' }
/** The jobs she can do: a launcher's shells, and whatever she's learned. */
export const jobsOf = (s: State, id: string): readonly Job['kind'][] => { const setup = setupOf(s.mission, id); return [...(setup.back === 'launcher' ? ['shell' as const] : []), ...skillsOf(setup).flatMap((k) => JOBS[k] ?? [])] }
/** What a job costs her. */
export function jobCost(s: State, id: string, job: Job): number {
  if (job.kind === 'bash') return has(s, id, 'free-bash') ? 0 : JOB_COST.bash
  if (job.kind !== 'lock') return JOB_COST[job.kind]
  const { tier } = setupOf(s.mission, job.unit)
  return tier === 'queen' ? Infinity : LOCK_COST[tier && tier !== 'voice' ? tier : 'guard']
}
/** Whether she could do that job from `where`. */
export function canJob(s: State, id: string, where: Tile, job: Job): boolean {
  const me = unitOf(s, id)
  if (!jobsOf(s, id).includes(job.kind) || ('unit' in job && !s.units.some((o) => o.id === job.unit)) || me.charge < jobCost(s, id, job)) return false
  if (job.kind === 'wall') return inside(s.mission, job.at) && distance(where, job.at) === 1 && !wallsFor(s, id).has(keyOf(...job.at)) && !present(s).some((o) => o.id !== id && same(at(o), job.at))
  if (job.kind === 'shell') { const d = distance(where, job.at); return me.shells > 0 && inside(s.mission, job.at) && d >= SHELL.range[0] && d <= SHELL.range[1] }
  if (job.kind === 'watch') return armedWith(s, id).some((arm) => isGun(weaponOf(s, id, arm)!))
  if (job.kind === 'blackout') return !(s.quiet && s.quiet.until > s.time)
  const t = unitOf(s, job.unit), setup = setupOf(s.mission, t.id), theirs = sideOf(s, t.id) !== sideOf(s, id)
  if (!t.here || setup.fixed) return false
  const reached = !t.kneels && theirs && !t.held && inSight(t, where) && distance(where, at(t)) <= handsOf(s, id, DECK_REACH)
  if (job.kind === 'jam') return reached && t.charge > 0
  if (job.kind === 'lock') return reached && !!setup.arms[job.arm] && t.hp[job.arm] > 0 && t.locked !== job.arm
  if (job.kind === 'take-over') return reached && !!setup.machine && !t.taken
  if (job.kind === 'bash') return !!shieldArm(s, me) && theirs && !t.kneels && !t.held && !setup.steady && distance(where, at(t)) === 1 && Math.abs(heightAt(s.mission, where) - heightAt(s.mission, at(t))) <= 1
  if (theirs || (t.id !== id && distance(where, at(t)) !== 1)) return false
  return job.kind === 'raise' ? t.kneels : !t.kneels && t.hp[job.part] < setup.hp[job.part]
}
function work(s: State, u: Unit, job: Job, cues: Cue[]) {
  const cost = jobCost(s, u.id, job), to = 'at' in job ? job.at : 'unit' in job ? at(unitOf(s, job.unit)) : null
  u.charge -= cost
  const face = job.kind === 'watch' ? job.face : to && !same(to, at(u)) ? toward(at(u), to) : null
  if (face) { u.face = face; cues.push({ kind: 'face', unit: u.id, face }) }
  if (cost) cues.push({ kind: 'charge', unit: u.id, now: u.charge, why: 'spent' })
  cues.push({ kind: 'job', unit: u.id, job })
  if (job.kind === 'wall') { s.cover.push({ id: `wall-${s.turns}`, hp: atPar(s, WALL_HP), at: job.at }); return }
  if (job.kind === 'watch') { u.watching = job.face; return }
  if (job.kind === 'blackout') { const side = sideOf(s, u.id) === 'crew' ? 'foe' : 'crew'; s.quiet = { side, until: s.time + QUIET_FOR }; cues.push({ kind: 'quiet', side }); return }
  if (job.kind === 'shell') {
    u.shells -= 1
    const under = shellTiles(s, job.at), power = atPar(s, SHELL.power)
    // A shell's dropped from afar: whoever's out of sight under it isn't hit (docs/foes.md, `unseen`, and a Queen up on her rig).
    for (const o of standing(s).filter((x) => under.some((t) => same(t, at(x))) && inSight(x, at(u)))) for (const part of ['legs', 'core'] as const) if (!s.over && !o.kneels && o.here && o.hp[part] > 0 && !(part === 'core' && o.held)) dealt(s, 'shell', u.id, o, part, power, false, cues)
    if (!s.over) blast(s, u.id, under, power, cues)
    return
  }
  const t = unitOf(s, job.unit)
  if (job.kind === 'jam') { t.charge = 0; cues.push({ kind: 'charge', unit: t.id, now: 0, why: 'spilled' }); return }
  if (job.kind === 'bash') { push(s, u.id, t, at(u), PUSH.blast, cues); return }
  if (job.kind === 'lock') { t.locked = job.arm; cues.push({ kind: 'locked', unit: t.id, arm: job.arm }); return }
  // A turret has nowhere to go, so it stays yours.
  if (job.kind === 'take-over') { t.taken = setupOf(s.mission, t.id).move > 0 ? 'turn' : 'mission'; t.watching = null; cues.push({ kind: 'taken', unit: t.id, by: u.id }); return }
  if (job.kind === 'raise') {
    s.happened.push({ kind: 'raised', by: u.id, whom: t.id })
    stand(s, t, cues)
  } else mend(s, t, job.part, atPar(s, MEND), cues)
  if (has(s, u.id, 'gives-charge') && t.id !== u.id) earn(t, 1, 'given', cues)
}
/** What the tile she's stopped on means: the way out, the line, or something worth picking up. */
function arrive(s: State, u: Unit, cues: Cue[]) {
  const { goal, prizes = [] } = s.mission
  if ((goal.kind === 'rescue' || goal.kind === 'escort') && goal.unit === u.id) {
    if (u.held ? same(at(u), setupOf(s.mission, u.id).collar!.route.at(-1)!) : goal.exit.some((t) => same(t, at(u)))) s.over = u.held ? { won: false, why: 'taken' } : { won: true }
    // Whoever walked her out is whoever's nearest when she gets there.
    if (s.over?.won) { const by = standing(s).filter((o) => isSeat(s, o.id)).sort((a, b) => distance(at(a), at(u)) - distance(at(b), at(u)))[0]; if (by) s.happened.push({ kind: 'carried', by: by.id, whom: u.id }) }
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
  const clocks = order(s).map((u) => ({ id: u.id, at: u.next, every: setupOf(s.mission, u.id).every * (u.hp.legs > 0 ? 1 : LAME_LATER) * (u.fast ? FAST : 1) }))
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
