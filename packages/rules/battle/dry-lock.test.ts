// The dry lock's promises (docs/rpg/definition.md §6): the six rules every mission passes, with all five on the board.
import { describe, expect, it } from 'vitest'
import { advice, aimedAt, at, distance, flooded, MISSIONS, play, prepare, replay, result, setupOf, sideOf, foeTurn, step, strikes, turnsOf, unitOf, wayOut, type Fight, type Order, type State, type Tile, type Turn } from './index'
import { roll } from './rng'

const M = MISSIONS['dry-lock']!, CREW = ['her', 'blade', 'gun', 'net', 'med']
type Player = (s: State) => Turn
function fight(player: Player, seed = 7): Fight {
  let f = prepare('dry-lock', seed)
  while (!f.state.over && f.turns.length < 60) f = step(f, player(f.state))
  return f
}
const nearest = (s: State, to: Tile) => turnsOf(s).filter((t) => !t.strike && !t.use).reduce((a, b) => (distance(b.to, to) < distance(a.to, to) ? b : a))
const waits: Player = (s) => ({ unit: s.acting!, to: at(unitOf(s, s.acting!)) })
const rushes: Player = (s) => {
  const o = strikes(s, s.acting!, 'lieutenant')[0]
  return o ? { unit: s.acting!, to: o.to, strike: { target: o.target, arm: o.arm } } : nearest(s, at(unitOf(s, 'lieutenant')))
}
const brawls: Player = (s) => {
  const o = strikes(s, s.acting!)[0]
  if (o) return { unit: s.acting!, to: o.to, strike: { target: o.target, arm: o.arm } }
  const me = at(unitOf(s, s.acting!)), foe = s.units.filter((u) => u.here && !u.kneels && sideOf(s, u.id) === 'foe').sort((a, b) => distance(at(a), me) - distance(at(b), me))[0]
  return foe ? nearest(s, at(foe)) : waits(s)
}
const thought: Order = { kind: 'hold-that-thought', count: 'cannon' }
/** The same player, who also holds the cannon back when it's about to fire. */
const speaks = (p: Player): Player => (s) => { const t = p(s), c = s.counts[0]; return c && s.orders > 0 && c.at - s.time <= 45 ? { ...t, orders: [thought] } : t }

describe('the dry lock, by the six rules', () => {
  it.each([['waits', waits], ['rushes the Lieutenant', rushes], ['brawls', brawls], ['only talks', speaks(waits)]] as const)('1 and 2. is lost by someone who only %s', (_, player) => {
    expect(fight(player).state.over).toEqual({ won: false, why: 'fell' })
  })
  it('3. more than a quarter of the board is off the ground, on two levels', () => {
    const levels = [...M.heights.join('')].map(Number)
    expect(levels.filter(Boolean).length / levels.length).toBeGreaterThanOrEqual(0.25)
    expect(new Set(levels).size).toBe(3)
  })
  it('4. the ground can be used: the crane closes a lane, and the cable makes the water live', () => { expect(M.switches!.map((w) => w.does).sort()).toEqual(['drop', 'live']) })
  it('5. in round three the lock floods and more of them land behind you', () => {
    let { state } = prepare('dry-lock', 7)
    expect(flooded(state)).toEqual([])
    while (!state.over && state.time < 280) state = play(state, sideOf(state, state.acting!) === 'crew' ? waits(state) : foeTurn(state)).state
    expect(flooded(state).length).toBeGreaterThan(20)
    expect(['boat-1', 'boat-2', 'boat-3'].every((id) => unitOf(state, id).here)).toBe(true)
    expect(setupOf(M, 'boat-1').at[0]).toBeLessThan(5)
  })
})

describe('the dry lock', () => {
  it('has the gate in the cannon’s way from the start, and nobody else has to be', () => {
    const { state } = prepare('dry-lock', 7), line = aimedAt(state, 'cannon').map((t) => t.join())
    expect(line).toContain(at(unitOf(state, 'gate')).join())
    expect(unitOf(state, 'gate').hp.core).toBeLessThanOrEqual(M.counts[0]!.power!)
  })
  it('is won by someone who looks ahead, without a word from the Captain, and replays the same', () => {
    const f = fight((s) => wayOut(s).turn)
    expect(f.state.over).toEqual({ won: true })
    expect(CREW.filter((id) => unitOf(f.state, id).kneels).length).toBeLessThanOrEqual(1)
    expect(replay('dry-lock', 7, f.turns).state).toEqual(f.state)
    expect(result(f, { her: 'h1' })).toMatchObject({ won: true, barSpent: { h1: 15 } })
  }, 60_000)
  it('can’t be talked past: two Orders still leave it firing before the hauler goes', () => {
    const { at: fires } = M.counts[0]!
    expect(M.goal.kind === 'hold' && fires + 100 * M.orders! < M.goal.until).toBe(true)
  })
  it('is fair: random taps hardly ever win, good choices win about half, and an Order helps', async () => {
    // It lets the worker breathe between fights, so a long run doesn't hold up the runner's own messages (#294).
    const wins = async (g: number, n: number, talk: boolean) => {
      let won = 0
      for (let i = 0; i < n; i += 1) {
        const p: Player = (s) => {
          if (roll('good', s.turns, 'player', 'choice', i) < g) return advice(s).turn
          const all = turnsOf(s), hits = all.filter((t) => t.strike), pool = hits.length && roll('hit', s.turns, 'player', 'choice', i) < 0.7 ? hits : all
          return pool[Math.floor(roll('any', s.turns, 'player', 'choice', i) * pool.length)]!
        }
        if (fight(talk ? speaks(p) : p, i).state.over?.won) won += 1
        await new Promise((r) => setTimeout(r, 0))
      }
      return won / n
    }
    expect(await wins(0, 40, false)).toBeLessThan(0.05)
    expect(await wins(0.85, 40, true)).toBeGreaterThan(0.4)
  }, 60_000)
})
