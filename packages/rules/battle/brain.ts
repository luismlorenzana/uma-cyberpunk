// How a foe chooses, and how the game knows a good turn from a poor one. Both weigh turns by playing them on a copy, so
// neither knows a number the player can't see.
import { aimedAt, at, behind, DIRS, distance, heightAt, inside, isGuest, keyOf, same, setupOf, sideOf, solid, standing, STEP, toward, unitOf } from './board'
import { signs } from './sign'
import { OPEN_COST, SIGN_COST, TEMPER } from './tuning'
import { marched, reachable, reaches, weaponOf } from './reach'
import { calls, chargedStrikes, dropIns, jobs, openings, smashes, strikes, throws, type Option } from './options'
import { openExits, wayOf } from './foes'
import { groundAt, isLive } from './terrain'
import { has, sideOn } from './skills'
import { aimable, blowFrom, closest, showing, shielded, targetable } from './strike'
import { jobsOf, play, previews, reached, take, type Took } from './turn'
import type { Cue, Job, Part, State, Tile, Turn } from './types'

const BREAK_WORTH = { left: 3, right: 3, legs: 4, core: 20 } satisfies Record<Part, number>

/** What a turn's cues are worth to `side`: harm done, parts broken, less the harm that comes back. */
function harm(s: State, cues: readonly Cue[], side: string): number {
  let worth = 0
  for (const c of cues) {
    // What a job is worth: a Charge spilled, a part mended, somebody back on her feet.
    if (c.kind === 'charge' && c.why === 'spilled' && cues.some((k) => k.kind === 'sign' || (k.kind === 'job' && k.job.kind === 'jam'))) worth += (sideOf(s, c.unit) !== side ? 1 : -1) * 2.5 * unitOf(s, c.unit).charge
    if (c.kind === 'mend') worth += 0.5 * (c.now - c.was) + (c.was === 0 ? 6 : 0)
    if (c.kind === 'rise') worth += 16
    if (c.kind === 'later' || c.kind === 'sooner') worth += 5
    if (c.kind === 'bared') worth += 4
    if (c.kind === 'pinned' && cues.some((k) => k.kind === 'sign')) worth += 4
    if (c.kind === 'marked') worth += 7
    if (c.kind === 'locked') worth += weaponOf(s, c.unit, c.arm) ? 5 : 2
    if (c.kind === 'taken') worth += 14
    if (c.kind === 'quiet') worth += 2 * standing(s).filter((u) => sideOf(s, u.id) === c.side && u.charge > 0).length
    if (c.kind !== 'hit' && c.kind !== 'break') continue
    // Harm to somebody in a Collar gains nobody anything but her weapon, and she'll need her Legs.
    if (unitOf(s, c.target).held) {
      if (c.kind === 'break') worth += c.part === 'legs' ? -8 : weaponOf(s, c.target, c.part as 'left' | 'right') ? 5 : -2
      continue
    }
    const theirs = sideOf(s, c.target) !== side
    const n = c.kind === 'hit' ? c.amount : BREAK_WORTH[c.part] + ((c.part === 'left' || c.part === 'right') && weaponOf(s, c.target, c.part) ? 6 : 0)
    worth += theirs ? n : -0.7 * n
  }
  return worth
}

/** On Story they leave whoever's hurt alone, and on Hard they finish her. */
function mood(s: State, target: string): number {
  const { temper } = s.mission
  return temper && unitOf(s, target).hp.core < setupOf(s.mission, target).hp.core * TEMPER.hurt ? TEMPER[temper] : 1
}
/** A foe's turn. The same state always gives the same one. */
export function foeTurn(s: State): Turn {
  const id = s.acting!, side = sideOf(s, id), { guards, escort } = setupOf(s.mission, id)
  if (unitOf(s, id).held) return marchedTurn(s, id)
  // Once she's free, she's who they want.
  const freed = s.units.find((u) => isGuest(s, u.id))
  // And whatever you're keeping safe is what they came for, or whoever's working the terminal.
  const kept = s.mission.goal.kind === 'hold' ? s.mission.goal.unit : null, workers = hackers(s)
  const ward = guards ? unitOf(s, guards) : null, close = !!escort && !!ward?.held
  const post = ward && (close ? behind(ward) : at(ward))
  const door = lastWay(s, id)
  const crowd = (to: Tile) => (door ? -0.6 * Math.min(...door.map((t) => distance(to, t))) : 0)
  const stay = (to: Tile) => crowd(to) + (post ? -(close ? 30 : 0.4) * distance(to, post) : 0)
  let best: { turn: Turn; worth: number } | null = null
  const weigh = (turn: Turn, worth: number) => { if (!best || worth > best.worth + 1e-9) best = { turn, worth } }
  // A duel's between two: she goes for the one she picked, and the others leave them to it.
  const { duel } = s, mine = (target: string) => !duel || (duel.by === id ? target === duel.whom : target !== duel.whom || wayOf(s, id) !== 'duel')
  const runs = setupOf(s.mission, id).runs, ordered = runs ? machineTurn(s, id, runs) : null
  if (ordered) return ordered
  const fair = strikes(s, id).filter((o) => mine(o.target))
  // Never the one she picked, even with nobody else in reach: the others hold, or move.
  for (const o of fair) {
    const picks: (Part | undefined)[] = weaponOf(s, id, o.arm)!.pattern === 'all' ? [undefined] : o.parts
    for (const part of picks) {
      const turn: Turn = { unit: id, to: o.to, strike: { target: o.target, arm: o.arm, ...(part && { part }) } }
      weigh(turn, harm(s, take(s, turn).cues, side) * (o.target === freed?.id ? 1.5 : o.target === kept ? 2.5 : workers.includes(o.target) ? 1.6 : 1) * mood(s, o.target) + stay(o.to) - 0.01 * o.path.length)
    }
  }
  // A terminal that's theirs to throw as well, if it hurts you more than it hurts them.
  for (const o of throws(s, id)) { const turn: Turn = { unit: id, to: o.to, use: o.what }, does = harm(s, take(s, turn).cues, side); if (does > 0) weigh(turn, does + stay(o.to) - 0.01 * o.path.length) }
  if (best) return (best as { turn: Turn }).turn
  // Nothing to strike with, or nobody in reach: get in someone's way.
  // In a duel the rest go for somebody else of yours: the one she picked is hers.
  const leaves = (u: { id: string }) => !!duel && duel.by !== id && wayOf(s, id) === 'duel' && u.id === duel.whom
  const crew = freed ? [freed] : duel?.by === id ? [unitOf(s, duel.whom)] : kept ? [unitOf(s, kept)] : standing(s).filter((u) => sideOf(s, u.id) !== side && !leaves(u))
  for (const step of reachable(s, id)) weigh({ unit: id, to: step.to }, -Math.min(...crew.map((u) => distance(step.to, at(u)))) + stay(step.to) - 0.01 * step.path.length - (step.path.some((t) => isLive(s, t)) || groundAt(s, step.to) === 'fire' ? 4 : 0))
  return best!.turn
}

/** Where whoever's shut the other ways out waits: by the last, once it's the last (docs/foes.md, `seal`). Not before. */
export const lastWay = (s: State, id: string): readonly Tile[] | undefined => (wayOf(s, id) === 'seal' && s.sealed.length > 0 && openExits(s).length === 1 ? openExits(s)[0]!.tiles : undefined)

/** A machine's turn: its one order, which anybody can read off it. It never does anything else. */
function machineTurn(s: State, id: string, runs: 'guard' | 'march' | 'shoot'): Turn {
  const u = unitOf(s, id), { guards, beat = [] } = setupOf(s.mission, id), near = (all: Option[]) => [...all].sort((a, b) => distance(at(unitOf(s, a.target)), at(u)) - distance(at(unitOf(s, b.target)), at(u)) || a.path.length - b.path.length)[0]
  const steps = reachable(s, id), hit = (o: Option): Turn => ({ unit: id, to: o.to, strike: { target: o.target, arm: o.arm } })
  if (runs === 'march') {
    // On to the next stop, and round again. Whoever's in reach from there gets it.
    const i = beat.findIndex((t) => same(t, at(u))), to = beat[(i + 1) % beat.length], step = to && steps.find((p) => same(p.to, to)), there = step?.to ?? at(u), o = near(strikes(s, id).filter((k) => same(k.to, there)))
    return o ? hit(o) : { unit: id, to: there }
  }
  const post = runs === 'guard' && guards ? unitOf(s, guards) : null, may = strikes(s, id).filter((o) => !post || distance(o.to, at(post)) <= 1), o = near(may)
  if (o) return hit(o)
  const goal = post ?? standing(s).filter((x) => sideOf(s, x.id) !== sideOf(s, id)).sort((a, b) => distance(at(a), at(u)) - distance(at(b), at(u)))[0]
  return { unit: id, to: goal ? [...steps].sort((a, b) => distance(a.to, at(goal)) - distance(b.to, at(goal)) || a.path.length - b.path.length)[0]!.to : at(u) }
}
/** A Collar's turn: on along the route, and whoever's in the way gets struck. She never chooses, so she can be read. */
function marchedTurn(s: State, id: string): Turn {
  const u = unitOf(s, id), { route } = setupOf(s.mission, id).collar!, to = u.pinned ? at(u) : marched(s, id).at(-1)!.to
  const next = route[route.findIndex((t) => same(t, to)) + 1]
  const face = next ? toward(to, next) : u.face
  const inTheWay = next && standing(s).find((o) => same(at(o), next) && sideOf(s, o.id) === 'crew')
  const arm = (['right', 'left'] as const).find((a) => weaponOf(s, id, a))
  return { unit: id, to, ...(inTheWay && arm ? { strike: { target: inTheWay.id, arm } } : { face }) }
}

/** The big attack that would lose it: the one to stop, or the one aimed at what you're keeping. */
function goalCount(s: State) {
  const { goal, counts } = s.mission
  if (goal.kind === 'cancel') return counts.find((c) => c.id === goal.count)
  if (goal.kind === 'beat') { const c = s.counts.find((k) => counts.find((x) => x.id === k.id)!.unit === goal.unit); return c && counts.find((k) => k.id === c.id) }
  const hers = goal.kind === 'hold' ? at(unitOf(s, goal.unit)) : null
  const c = hers && s.counts.find((k) => aimedAt(s, k.id).some((t) => same(t, hers)))
  return c ? counts.find((k) => k.id === c.id) : undefined
}
/** Where she'd stand to hit what the mission is about, past any shield. */
function goodGround(s: State, id: string): Tile[] {
  const goal = goalCount(s)
  if (!goal) return []
  const t = unitOf(s, goal.unit), out: Tile[] = []
  const arms = (['right', 'left'] as const).flatMap((a) => weaponOf(s, id, a) ?? [])
  s.mission.heights.forEach((row, z) => [...row].forEach((_, x) => {
    const from = sideOn(s, t, [x, z])
    if (!shielded(s, t, from) && showing(t, from).includes(goal.part) && arms.some((w) => reaches(s, w, [x, z], at(t)))) out.push([x, z])
  }))
  return out
}

/** Whoever could work the terminal a hack needs: the Decks on their feet. */
function hackers(s: State): string[] {
  return s.mission.goal.kind === 'hack' ? standing(s).filter((u) => sideOf(s, u.id) === 'crew' && !isGuest(s, u.id) && has(s, u.id, 'jam')).map((u) => u.id) : []
}
/** How many steps she is from the nearest of those tiles, by the ground alone: walls, cover, doors and height, but not people. */
export function stepsTo(s: State, id: string, tiles: readonly Tile[], from: Tile = at(unitOf(s, id))): number {
  const climb = setupOf(s.mission, id).climb, shut = new Set([...solid(s), ...s.cover.map((c) => c.at)].map((t) => keyOf(...t)))
  const goal = new Set(tiles.map((t) => keyOf(...t))), seen = new Set([keyOf(...from)])
  let edge: Tile[] = [from]
  for (let n = 0; edge.length && n < 60; n += 1) {
    if (edge.some((t) => goal.has(keyOf(...t)))) return n
    const next: Tile[] = []
    for (const t of edge) for (const d of DIRS) {
      const to: Tile = [t[0] + STEP[d][0], t[1] + STEP[d][1]], k = keyOf(...to)
      if (!inside(s.mission, to) || seen.has(k) || (shut.has(k) && !goal.has(k)) || Math.abs(heightAt(s.mission, to) - heightAt(s.mission, t)) > climb) continue
      seen.add(k)
      next.push(to)
    }
    edge = next
  }
  return 60
}

/** How near a rescue, an escort, a hack or a place is, in the same coin as harm. Held: how close somebody with the Charge is
 * to her back, and how long they have. Free, or brought through: how far she still has to walk, and who's near enough to stop
 * her. A place: how far the nearest of yours has to go. A terminal: how often it's been worked, and how far the nearest Deck is
 * from it. */
function hope(s: State): number {
  const { goal } = s.mission
  if (goal.kind === 'reach') {
    const mine = standing(s).filter((u) => sideOf(s, u.id) === 'crew' && !isGuest(s, u.id) && !setupOf(s.mission, u.id).fixed)
    // And whoever of theirs is standing at the place has to be moved off it.
    const held = standing(s).filter((o) => sideOf(s, o.id) === 'foe' && !setupOf(s.mission, o.id).fixed && goal.tiles.some((t) => distance(t, at(o)) <= 1)).length
    return mine.length ? -6 * Math.min(...mine.map((u) => stepsTo(s, u.id, goal.tiles))) - 10 * held : -400
  }
  if (goal.kind === 'hack') {
    const w = s.mission.switches!.find((k) => k.id === goal.terminal)!, decks = hackers(s)
    const near = decks.length ? Math.min(...decks.map((id) => stepsTo(s, id, DIRS.map((d): Tile => [w.at[0] + STEP[d][0], w.at[1] + STEP[d][1]])) + 0.15 * (setupOf(s.mission, id).hp.core - unitOf(s, id).hp.core))) : 30
    return 45 * s.worked - 4 * near
  }
  // Somebody brought through has only one way, and it's worth more to keep her whole than to hurry her.
  if (goal.kind === 'escort') {
    const her = unitOf(s, goal.unit), near = standing(s).filter((u) => sideOf(s, u.id) === 'foe').reduce((n, f) => n + Math.max(0, 5 - distance(at(f), at(her))), 0)
    return 70 - 5 * stepsTo(s, her.id, goal.exit) - 1.5 * near + 1.5 * her.hp.core
  }
  if (goal.kind !== 'rescue') return 0
  const her = unitOf(s, goal.unit)
  if (!her.held) {
    const foes = standing(s).filter((u) => sideOf(s, u.id) === 'foe')
    const near = foes.reduce((n, f) => n + Math.max(0, 5 - distance(at(f), at(her))), 0)
    return 70 - 5 * Math.min(...goal.exit.map((t) => distance(t, at(her)))) - near + her.hp.core * 0.6
  }
  const { route, march } = setupOf(s.mission, her.id).collar!, here = route.findIndex((t) => same(t, at(her)))
  const on = her.pinned ? here : Math.min(route.length - 1, here + (her.hp.legs > 0 ? march : 1))
  let best = -20
  for (const u of standing(s)) {
    if (sideOf(s, u.id) !== 'crew') continue
    const i = u.next <= her.next ? here : on, [x, z] = route[i]!, ahead = route[i + 1] ?? route[i]!
    const [dx, dz] = STEP[toward([x, z], ahead)], back: Tile = [x - dx, z - dz]
    const stood = standing(s).find((o) => o.id !== u.id && same(at(o), back))
    best = Math.max(best, -1.5 * distance(at(u), back) - 5 * Math.max(0, OPEN_COST - u.charge - 1) - (stood && sideOf(s, stood.id) === 'foe' ? 2 + 0.5 * stood.hp.core : 0))
  }
  return best + 2.5 * Math.ceil((route.length - 1 - here) / march) + (her.pinned ? 2.5 : 0)
}

/** What the big attacks would do to yours if they landed on where everyone stands, and what's coming down on them. */
function threat(s: State): number {
  const falling = (s.mission.changes ?? []).filter((c) => c.shells && !s.changed.includes(c.id)).reduce((n, { shells }) => n + standing(s).filter((u) => sideOf(s, u.id) === 'crew' && !setupOf(s.mission, u.id).fixed && shells!.tiles.some((t) => same(t, at(u)))).length * shells!.power * 0.7, 0)
  return falling + s.counts.reduce((sum, c) => {
    const { power = 0 } = s.mission.counts.find((k) => k.id === c.id)!
    if (!power) return sum
    const tiles = aimedAt(s, c.id)
    return standing(s).reduce((n, u) => (sideOf(s, u.id) === 'crew' && tiles.some((t) => same(t, at(u))) ? n + Math.min(power, u.hp.core) * 0.7 : n), sum)
  }, 0)
}

/** What a turn is worth to the crew: for hints, and for playing the crew in tests. Not shown to the player as a number. */
export function worthOf(s: State, turn: Turn): number {
  return score(s, turn, take(s, turn), goodGround(s, turn.unit))
}

function score(s: State, turn: Turn, { state, cues }: Took, ground: Tile[]): number {
  if (state.over) return state.over.won ? 1000 : -1000
  if (reached(state)) return 1000
  const { kind } = s.mission.goal
  if (kind === 'rescue' || kind === 'escort' || kind === 'reach' || kind === 'hack') return harm(s, cues, 'crew') + hope(state) - hope(s)
  if (kind === 'hold' || kind === 'beat' || kind === 'clear') {
    const foes = standing(state).filter((u) => sideOf(state, u.id) === 'foe'), me = unitOf(state, turn.unit)
    // Wearing down the part that's going to fire counts for more, because it's the only thing on the board with a clock on it.
    const wear = s.counts.reduce((n, c) => { const k = s.mission.counts.find((x) => x.id === c.id)!; return n + unitOf(s, k.unit).hp[k.part] - unitOf(state, k.unit).hp[k.part] }, 0)
    const { goal: aim } = s.mission, hers = aim.kind === 'beat' ? 0.5 * (unitOf(s, aim.unit).hp.core - unitOf(state, aim.unit).hp.core) : 0
    const ground = goodGround(state, turn.unit), far = ground.length ? Math.min(...ground.map((t) => distance(t, at(me)))) : aim.kind === 'beat' ? 0.5 * distance(at(me), at(unitOf(state, aim.unit))) : 0
    return harm(s, cues, 'crew') + threat(s) - threat(state) + 0.8 * wear + hers - 0.9 * far - (foes.length ? 0.4 * Math.min(...foes.map((f) => distance(at(f), at(me)))) : 0)
  }
  const goal = goalCount(s)
  const onGoal = goal ? unitOf(s, goal.unit).hp[goal.part] - unitOf(state, goal.unit).hp[goal.part] : 0
  const near = ground.length ? Math.min(...ground.map((g) => distance(g, turn.to))) : 0
  return harm(s, cues, 'crew') + onGoal * 0.5 - near * 0.5
}

/** Every turn she could take, for looking through them all. */
export function turnsOf(s: State): Turn[] {
  const id = s.acting!
  const holds = reachable(s, id).map((p): Turn => ({ unit: id, to: p.to }))
  const strike = (o: Option) => (weaponOf(s, id, o.arm)!.pattern === 'all' ? [undefined] : o.parts)
    .map((part): Turn => ({ unit: id, to: o.to, ...(o.drop && { drop: o.drop }), strike: { target: o.target, arm: o.arm, ...(part && { part }), ...(o.charged && { charged: true }), ...(o.called && { called: true }) } }))
  return [...strikes(s, id).flatMap(strike), ...chargedStrikes(s, id).flatMap(strike), ...calls(s, id).flatMap(strike), ...dropIns(s, id).flatMap(strike), ...openings(s, id).map((o): Turn => ({ unit: id, to: o.to, open: o.whom })), ...throws(s, id).map((o): Turn => ({ unit: id, to: o.to, use: o.what })), ...smashes(s, id).map(({ to, prop, arm }): Turn => ({ unit: id, to, smash: { prop, arm } })), ...jobTurns(s, id), ...signTurns(s, id), ...holds]
}
/** Her job, from wherever it does something: a shell on somebody, a jam, a mend. A wall, a watch and a bash that only shoves are
 * left to the player, because what they're worth is what doesn't happen next. */
function jobTurns(s: State, id: string): Turn[] {
  const does: readonly Job['kind'][] = jobsOf(s, id).filter((k) => k !== 'wall' && k !== 'watch')
  if (!does.length) return []
  const foes = standing(s).filter((u) => sideOf(s, u.id) === 'foe')
  return reachable(s, id).flatMap((p) => jobs(s, id, p.to).filter((j) => does.includes(j.kind) && (j.kind !== 'shell' || foes.some((f) => same(at(f), j.at)))).map((job): Turn => ({ unit: id, to: p.to, job })))
}
/** Her signature, from where she is, and one that starts at her own feet from anywhere she can walk to. A swap is left to the player: what it's worth
 * is who's in trouble. */
function signTurns(s: State, id: string): Turn[] {
  const shape = setupOf(s.mission, id).signature?.shape
  if (!shape || shape === 'swap' || unitOf(s, id).charge < SIGN_COST) return []
  const from = shape !== 'leap' && shape !== 'mark' && shape !== 'field' ? reachable(s, id).map((p) => p.to) : [at(unitOf(s, id))]
  return from.flatMap((to) => signs(s, id, to).map((aim): Turn => ({ unit: id, to, sign: aim })))
}
/** With ten on the board there are hundreds of turns, and playing each one takes too long to look ahead. So the strikes are
 * first sized up by their own numbers, and only the likely ones are played. */
const LIKELY = 16
function likelyTurns(s: State): Turn[] {
  const all = turnsOf(s)
  if ((s.mission.goal.kind !== 'hold' && s.mission.goal.kind !== 'beat' && s.mission.goal.kind !== 'clear') || all.length <= LIKELY * 2) return all
  const guess = (t: Turn): number => {
    if (t.job) return t.job.kind === 'raise' ? 30 : t.job.kind === 'mend' ? 5 + (unitOf(s, t.job.unit).hp[t.job.part] === 0 ? 8 : 0) : t.job.kind === 'jam' ? 3 * unitOf(s, t.job.unit).charge : t.job.kind === 'take-over' ? 20 : t.job.kind === 'lock' || t.job.kind === 'bash' ? 4 : 10
    if (!t.strike) return 0
    const { target, arm, part } = t.strike, u = unitOf(s, target), w = weaponOf(s, t.unit, arm, t.to)!, blow = blowFrom(s, w, t.to, u, 'strike')
    const seen = targetable(s, u, t.to, w, t.strike.called), parts = w.pattern === 'all' ? seen : [part ?? closest(u, seen)]
    const sum = parts.reduce((n, p) => n + Math.min(blow.amount, u.hp[p]) + (u.hp[p] <= blow.amount ? BREAK_WORTH[p] + 4 : 0), 0)
    return sum + (t.strike.charged ? 1 : 0) - (u.charge && blow.from !== 'back' ? 3 : 0)
  }
  const ground = goodGround(s, s.acting!)
  const near = (t: Turn) => (ground.length ? Math.min(...ground.map((k) => distance(k, t.to))) : 0) + 0.3 * Math.min(...standing(s).filter((u) => sideOf(s, u.id) === 'foe').map((f) => distance(at(f), t.to)), 99)
  const work = all.filter((t) => t.job).map((t) => [t, guess(t) - 0.1 * distance(t.to, at(unitOf(s, t.unit)))] as const).sort((a, b) => b[1] - a[1]).slice(0, 5)
  // Signatures are few and each is worth playing out, but a field has a lot of tiles that touch the same people.
  const big = all.filter((t) => t.sign), some = big.filter((_, i) => i % Math.ceil(big.length / 14 || 1) === 0)
  const hits = all.filter((t) => t.strike).map((t) => [t, guess(t)] as const).sort((a, b) => b[1] - a[1]).slice(0, LIKELY)
  const holds = all.filter((t) => !t.strike && !t.use && !t.smash && !t.job && !t.sign).map((t) => [t, near(t)] as const).sort((a, b) => a[1] - b[1]).slice(0, 5)
  return [...hits, ...work, ...holds].map(([t]) => t).concat(some, all.filter((t) => t.use || t.smash))
}
/** Score every candidate against the same board. A longer move adds many more strikes,
 * but the exposed tiles and the crew member's reach are the same for all of them. */
function scored(s: State) {
  const ground = goodGround(s, s.acting!), preview = previews(s)
  return likelyTurns(s).map((turn) => ({ turn, worth: score(s, turn, preview(turn), ground) }))
}

/** The best turn there is, going only by what this turn does. */
export function advice(s: State): { turn: Turn; worth: number } {
  return scored(s).reduce((a, b) => (b.worth > a.worth + 1e-9 ? b : a))
}

/** Whether it can still be won from here, going by `advice` to the end, and in how many of the crew's turns. */
export function outlook(from: State): { won: boolean; turns: number; down: number } {
  let s = from, turns = 0
  while (!s.over && turns < 40) {
    const crew = sideOf(s, s.acting!) === 'crew'
    if (crew) turns += 1
    s = play(s, crew ? advice(s).turn : foeTurn(s)).state
  }
  return { won: !!s.over?.won, turns, down: s.units.filter((u) => u.kneels && sideOf(s, u.id) === 'crew').length }
}
/** The turn to point at when someone's stuck: of the likeliest few, the one that wins with the
 * most of them standing, then soonest. Looks to the end, so ask for
 * it when a hint is due and not on every tap. */
export function wayOut(s: State): { turn: Turn; won: boolean } {
  const likely = scored(s).sort((a, b) => b.worth - a.worth).slice(0, 20)
  let best: { turn: Turn; won: boolean; turns: number; down: number } | null = null
  for (const [i, { turn }] of likely.entries()) {
    // The likeliest few, and the rest only while none of them wins: saying it's lost when it isn't is the worse mistake.
    if (i >= 7 && best) break
    const ends = outlook(play(s, turn).state)
    if (ends.won && (!best || ends.down < best.down || (ends.down === best.down && ends.turns < best.turns))) best = { turn, ...ends }
  }
  return best ?? { turn: likely[0]!.turn, won: false }
}
