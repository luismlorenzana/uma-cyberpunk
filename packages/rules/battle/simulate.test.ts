// How hard a mission is, measured by the game's own players. It does nothing in CI. Ask for it by name:
//
//   SIM=dry-lock N=200 G=0.75,0.85 pnpm --filter @cyber/rules test simulate
//
// G is how often a player makes a good choice, and otherwise taps at random, mostly at somebody. A good choice is the best one
// this turn, or with AHEAD=1 the one that wins from there, which is slower. Every change to a rule or a number is measured here
// before and after, on the same seeds. G can also be `wait` and `rush`: nobody should win like that. KIT and CREW are JSON, by seat: KIT='{"blade":{"right":"lance"}}' changes a rig, and
// CREW='{"net":{"ranks":{"deck":5}}}' says how far she's got. TERMS='{"difficulty":"hard"}' is the briefing's.
//
// An Operation's objective after its road, with what the road left carried (docs/rpg/definition.md §3, "What carries"):
//
//   OP=the-roofs,capital-nacre N=100 G=0.85 pnpm --filter @cyber/rules test simulate
//
// Of the roads won, how often the objective's won fresh, with what carried, and after each of the stop's three choices.
import { expect, it } from 'vitest'
import { advice, groundStop, MISSIONS, prepare, seatsOf, sideOf, step, turnsOf, wayOut, wornBy, type Carried, type Crew, type Fight, type Kit, type State, type Terms, type Turn } from './index'
import { rushes, waits } from './players'
import { roll } from './rng'

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {}

/** Somebody who chooses well that often. The same player in every test that says so. */
const player = (how: string, i: number): ((s: State) => Turn) => (how === 'wait' ? waits : how === 'rush' ? rushes : careful(Number(how), i))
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

it.runIf(env.OP)(`${env.OP}: an Operation's objective, after its road`, async () => {
  const [road, objective] = env.OP!.split(','), n = Number(env.N ?? 100), good = Number(env.G ?? 0.85), crew = env.CREW ? JSON.parse(env.CREW) as Crew : undefined
  const play = (f: Fight, i: number) => { while (!f.state.over && f.turns.length < 80) f = step(f, careful(good, i)(f.state)); return f }
  const won = { road: 0, fresh: 0, carried: 0, mend: 0, stand: 0, full: 0 }
  for (let i = 0; i < n; i += 1) {
    // A road that's lost is fought again, so only what a won road leaves goes on.
    const r = play(prepare(road!, 100 + i, {}, undefined, crew), i)
    if (!r.state.over?.won) continue
    won.road += 1
    const seats = seatsOf(road!), on = seatsOf(objective!), c: Carried = { operation: env.OP!, worn: wornBy(r.state, Object.fromEntries(seats.map((s) => [s, s]))) }
    const terms = (x: Carried): Terms => ({ carried: Object.fromEntries(on.flatMap((s, k) => { const w = x.worn[seats[k]!]; return w ? [[s, w]] : [] })), ...(x.full && { full: true as const }) })
    const fight = (t?: Terms) => (play(prepare(objective!, 500 + i, {}, undefined, crew, t), i).state.over?.won ? 1 : 0)
    const parts = Object.entries(c.worn).flatMap(([her, w]) => w.broken.filter((p) => p !== 'core').map((part) => ({ her, part }))), down = Object.entries(c.worn).find(([, w]) => w.broken.includes('core'))?.[0]
    won.fresh += fight(); won.carried += fight(terms(c)); won.full += fight(terms(groundStop(c, { charge: true })))
    won.mend += fight(parts.length ? terms(groundStop(c, { mend: parts.slice(0, 2) })) : terms(c))
    won.stand += fight(down ? terms(groundStop(c, { stand: down })) : terms(c))
    await new Promise((r) => setImmediate(r))
  }
  console.log(`${env.OP} · good ${good}: of ${won.road} roads won, the objective's won ${won.fresh} fresh, ${won.carried} with what carried, and after the stop ${won.mend} mending two, ${won.stand} standing one up, ${won.full} with full Charge`)
  expect(won.road).toBeGreaterThan(0)
}, 3_600_000)
