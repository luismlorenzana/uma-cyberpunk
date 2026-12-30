// The game's own players, for the tests and the simulator (docs/rpg/definition.md §6, docs/operations.md): somebody who only
// waits, somebody who only runs at the goal, and somebody who chooses well that often and otherwise taps at random. The same
// player in every test that says so. Nothing here is the game's: it's how the game is measured.
import { at, DIRS, distance, isGuest, sideOf, standing, STEP, unitOf } from './board'
import { advice, stepsTo, turnsOf } from './brain'
import { strikes } from './options'
import { roll } from './rng'
import { has } from './skills'
import { canUse } from './turn'
import type { State, Tile, Turn } from './types'

const ring = ([x, z]: Tile): Tile[] => DIRS.map((d): Tile => [x + STEP[d][0], z + STEP[d][1]])

export type Player = (s: State) => Turn

export const waits: Player = (s) => { const u = unitOf(s, s.acting!); return { unit: u.id, to: [u.x, u.z] } }

const plain = (t: Turn) => !t.strike && !t.job && !t.sign && !t.use && !t.smash && !t.open
/** Her own move that ends nearest those tiles, by the ground. */
function toward(s: State, tiles: readonly Tile[]): Turn {
  const moves = turnsOf(s).filter(plain), id = s.acting!
  const far = (t: Turn) => stepsTo(s, id, tiles, t.to)
  return moves.reduce((a, b) => (far(b) < far(a) ? b : a))
}
/** Straight at whoever or whatever it's about, and nobody else: whoever she can hit of it, from wherever she is, or a step nearer. */
export const rushes: Player = (s) => {
  const { goal, counts } = s.mission, id = s.acting!
  if (goal.kind === 'reach') return toward(s, goal.tiles)
  if (goal.kind === 'escort') return toward(s, isGuest(s, id) ? goal.exit : [at(unitOf(s, goal.unit))])
  if (goal.kind === 'hack') {
    const w = s.mission.switches!.find((k) => k.id === goal.terminal)!, beside = ring(w.at)
    const work = turnsOf(s).find((t) => t.use === w.id && canUse(s, id, t.to, w.id))
    if (work) return work
    // Whoever can't work it runs with whoever can, and leaves her the terminal.
    const deck = standing(s).find((u) => u.id !== id && sideOf(s, u.id) === 'crew' && has(s, u.id, 'jam'))
    return has(s, id, 'jam') || !deck ? toward(s, beside) : toward(s, ring(at(deck)).filter((t) => !beside.some((b) => b[0] === t[0] && b[1] === t[1])))
  }
  const me = at(unitOf(s, id)), foes = standing(s).filter((u) => sideOf(s, u.id) === 'foe').sort((a, b) => distance(at(a), me) - distance(at(b), me))
  const it = goal.kind === 'cancel' ? counts[0]!.unit : goal.kind === 'hold' ? counts[0]?.unit ?? goal.unit : goal.kind === 'clear' ? foes[0]?.id : goal.unit
  if (!it) return waits(s)
  const o = sideOf(s, it) === 'foe' ? strikes(s, id, it)[0] : undefined
  if (o) return { unit: id, to: o.to, strike: { target: o.target, arm: o.arm } }
  return toward(s, [at(unitOf(s, it))])
}
/** Somebody who chooses well that often, and otherwise taps at random, mostly at somebody. `i` keeps one player's slips their own. */
export const careful = (good: number, i: number): Player => (s) => {
  if (roll('good', s.turns, 'player', 'choice', i) < good) return advice(s).turn
  const all = turnsOf(s), hits = all.filter((t) => t.strike), pool = hits.length && roll('hit', s.turns, 'player', 'choice', i) < 0.7 ? hits : all
  return pool[Math.floor(roll('any', s.turns, 'player', 'choice', i) * pool.length)]!
}
