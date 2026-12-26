// How hard a mission is, measured by the game's own players. It does nothing in CI. Ask for it by name:
//
//   SIM=dry-lock N=200 G=0.75,0.85 pnpm --filter @cyber/rules test simulate
//
// G is how often a player makes a good choice, and otherwise taps at random, mostly at somebody. A good choice is the best one
// this turn, or with AHEAD=1 the one that wins from there, which is slower. Every change to a rule or a number is measured here
// before and after, on the same seeds. G can also be `wait` and `rush`: nobody should win like that. KIT and CREW are JSON, by seat: KIT='{"blade":{"right":"lance"}}' changes a rig, and
// CREW='{"net":{"ranks":{"deck":5}}}' says how far she's got. TERMS='{"difficulty":"hard"}' is the briefing's.
import { expect, it } from 'vitest'
import { advice, MISSIONS, prepare, sideOf, step, strikes, turnsOf, unitOf, wayOut, type Crew, type Fight, type Kit, type State, type Terms, type Turn } from './index'
import { roll } from './rng'

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {}

/** Somebody who chooses well that often. The same player in every test that says so. */
const player = (how: string, i: number): ((s: State) => Turn) => (how === 'wait' ? waits : how === 'rush' ? rushes : careful(Number(how), i))
const waits = (s: State): Turn => { const u = unitOf(s, s.acting!); return { unit: u.id, to: [u.x, u.z] } }
/** Straight at whoever or whatever it's about, and nobody else. */
function rushes(s: State): Turn {
  const { goal, counts } = s.mission, it = goal.kind === 'cancel' ? counts[0]!.unit : goal.kind === 'hold' ? counts[0]?.unit ?? goal.unit : goal.unit, to = unitOf(s, it), all = turnsOf(s), o = sideOf(s, it) === 'foe' ? strikes(s, s.acting!, it)[0] : undefined
  if (o) return { unit: s.acting!, to: o.to, strike: { target: o.target, arm: o.arm } }
  const far = (t: Turn) => Math.abs(t.to[0] - to.x) + Math.abs(t.to[1] - to.z)
  return all.filter((t) => !t.strike && !t.job && !t.sign && !t.use && !t.smash).reduce((a, b) => (far(b) < far(a) ? b : a))
}
const careful = (good: number, i: number) => (s: State): Turn => {
  if (roll('good', s.turns, 'player', 'choice', i) < good) return (env.AHEAD ? wayOut(s) : advice(s)).turn
  // SLIPS=plain: a mistake is a poor move or a poor strike, and never Charge thrown away.
  const every = turnsOf(s), all = env.SLIPS === 'plain' ? every.filter((t) => !t.sign && !t.job && !t.use && !t.strike?.charged && !t.strike?.called && !t.drop) : every, hits = all.filter((t) => t.strike), pool = hits.length && roll('hit', s.turns, 'player', 'choice', i) < 0.7 ? hits : all
  return pool[Math.floor(roll('any', s.turns, 'player', 'choice', i) * pool.length)]!
}
function fight(mission: string, chooses: (s: State) => Turn, seed: number): Fight {
  // At a bench, everybody takes the arm in turn.
  const { bench } = MISSIONS[mission]!, kit: Kit = env.KIT ? JSON.parse(env.KIT) as Kit : bench ? { [bench.seats[seed % bench.seats.length]!]: { [bench.side]: bench.arm } } : {}
  let f = prepare(mission, seed, kit, undefined, env.CREW ? JSON.parse(env.CREW) as Crew : undefined, env.TERMS ? JSON.parse(env.TERMS) as Terms : undefined)
  while (!f.state.over && f.turns.length < 80) f = step(f, chooses(f.state))
  return f
}

it.runIf(env.SIM)(`${env.SIM}: how often it's won`, () => {
  const n = Number(env.N ?? 100), rows = (env.G ?? '0,0.7,0.85,1').split(',').map((g) => {
    let won = 0, turns = 0, down = 0
    for (let i = 0; i < n; i += 1) {
      const { state, turns: mine } = fight(env.SIM!, player(g, i), i)
      if (!state.over?.won) continue
      won += 1; turns += mine.length; down += state.units.filter((u) => u.kneels && sideOf(state, u.id) === 'crew').length
    }
    return { good: g, won: `${won} of ${n}`, turns: won ? (turns / won).toFixed(1) : '–', kneeling: won ? (down / won).toFixed(1) : '–' }
  })
  for (const r of rows) console.log(`${env.SIM} · good ${r.good}: won ${r.won}, in ${r.turns} turns, ${r.kneeling} kneeling`)
  expect(rows.length).toBeGreaterThan(0)
}, 600_000)
