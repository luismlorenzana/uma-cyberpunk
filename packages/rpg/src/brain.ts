// How a foe chooses, and how the game knows a good turn from a poor one. Both weigh turns by playing them on a copy, so
// neither knows a number the player can't see.
import { at, distance, fromSide, setupOf, sideOf, standing, unitOf } from './board'
import { reachable, reaches, weaponOf } from './reach'
import { strikes } from './options'
import { showing, shielded } from './strike'
import { play, take } from './turn'
import type { Cue, Part, State, Tile, Turn } from './types'

const BREAK_WORTH = { left: 3, right: 3, legs: 4, core: 20 } satisfies Record<Part, number>

/** What a turn's cues are worth to `side`: harm done, parts broken, less the harm that comes back. */
function harm(s: State, cues: readonly Cue[], side: string): number {
  let worth = 0
  for (const c of cues) {
    if (c.kind !== 'hit' && c.kind !== 'break') continue
    const theirs = sideOf(s, c.target) !== side
    const n = c.kind === 'hit' ? c.amount : BREAK_WORTH[c.part] + ((c.part === 'left' || c.part === 'right') && weaponOf(s, c.target, c.part) ? 6 : 0)
    worth += theirs ? n : -0.7 * n
  }
  return worth
}

/** A foe's turn. The same state always gives the same one. */
export function foeTurn(s: State): Turn {
  const id = s.acting!, side = sideOf(s, id), { guards } = setupOf(s.mission, id)
  const post = guards ? at(unitOf(s, guards)) : null
  const stay = (to: Tile) => (post ? -0.4 * distance(to, post) : 0)
  let best: { turn: Turn; worth: number } | null = null
  const weigh = (turn: Turn, worth: number) => { if (!best || worth > best.worth + 1e-9) best = { turn, worth } }
  for (const o of strikes(s, id)) {
    const picks: (Part | undefined)[] = weaponOf(s, id, o.arm)!.pattern === 'one' ? o.parts : [undefined]
    for (const part of picks) {
      const turn: Turn = { unit: id, to: o.to, strike: { target: o.target, arm: o.arm, ...(part && { part }) } }
      weigh(turn, harm(s, take(s, turn).cues, side) + stay(o.to) - 0.01 * o.path.length)
    }
  }
  if (best) return (best as { turn: Turn }).turn
  // Nothing to strike with, or nobody in reach: get in someone's way.
  const crew = standing(s).filter((u) => sideOf(s, u.id) !== side)
  for (const step of reachable(s, id)) weigh({ unit: id, to: step.to }, -Math.min(...crew.map((u) => distance(step.to, at(u)))) + stay(step.to) - 0.01 * step.path.length)
  return best!.turn
}

/** Where she'd stand to hit what the mission is about, past any shield. */
function goodGround(s: State, id: string): Tile[] {
  const goal = s.mission.counts.find((c) => c.id === s.mission.goal.count)
  if (!goal) return []
  const t = unitOf(s, goal.unit), out: Tile[] = []
  const arms = (['right', 'left'] as const).flatMap((a) => weaponOf(s, id, a) ?? [])
  s.mission.heights.forEach((row, z) => [...row].forEach((_, x) => {
    const from = fromSide(t, [x, z])
    if (!shielded(s, t, from) && showing(t, from).includes(goal.part) && arms.some((w) => reaches(s, w, [x, z], at(t)))) out.push([x, z])
  }))
  return out
}

/** What a turn is worth to the crew: for hints, and for playing the crew in tests. Not shown to the player as a number. */
export function worthOf(s: State, turn: Turn): number {
  const { state, cues } = take(s, turn)
  if (state.over) return state.over.won ? 1000 : -1000
  const goal = s.mission.counts.find((c) => c.id === s.mission.goal.count)
  const onGoal = goal ? unitOf(s, goal.unit).hp[goal.part] - unitOf(state, goal.unit).hp[goal.part] : 0
  const ground = goodGround(s, turn.unit)
  const near = ground.length ? Math.min(...ground.map((g) => distance(g, turn.to))) : 0
  return harm(s, cues, 'crew') + onGoal * 0.5 - near * 0.5
}

/** Every turn she could take, for looking through them all. */
export function turnsOf(s: State): Turn[] {
  const id = s.acting!
  const holds = reachable(s, id).map((p): Turn => ({ unit: id, to: p.to }))
  return [...strikes(s, id).flatMap((o) => (weaponOf(s, id, o.arm)!.pattern === 'one' ? o.parts : [undefined]).map((part): Turn => ({ unit: id, to: o.to, strike: { target: o.target, arm: o.arm, ...(part && { part }) } }))), ...holds]
}
/** The best turn there is, going only by what this turn does. */
export function advice(s: State): { turn: Turn; worth: number } {
  return turnsOf(s).map((turn) => ({ turn, worth: worthOf(s, turn) })).reduce((a, b) => (b.worth > a.worth + 1e-9 ? b : a))
}

/** Whether it can still be won from here, going by `advice` to the end, and in how many of the crew's turns. */
export function outlook(from: State): { won: boolean; turns: number } {
  let s = from, turns = 0
  while (!s.over && turns < 40) {
    const crew = sideOf(s, s.acting!) === 'crew'
    if (crew) turns += 1
    s = play(s, crew ? advice(s).turn : foeTurn(s)).state
  }
  return { won: !!s.over?.won, turns }
}
/** The turn to point at when someone's stuck: of the likeliest few, the one that wins soonest. Looks to the end, so ask for
 * it when a hint is due and not on every tap. */
export function wayOut(s: State): { turn: Turn; won: boolean } {
  const likely = turnsOf(s).map((turn) => ({ turn, worth: worthOf(s, turn) })).sort((a, b) => b.worth - a.worth).slice(0, 7)
  let best: { turn: Turn; won: boolean; turns: number } | null = null
  for (const { turn } of likely) {
    const ends = outlook(play(s, turn).state)
    if (ends.won && (!best || ends.turns < best.turns)) best = { turn, ...ends }
  }
  return best ?? { turn: likely[0]!.turn, won: false }
}
