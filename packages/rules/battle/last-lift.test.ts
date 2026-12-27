// The first fight's promises (docs/rpg/definition.md §5): a pair can finish in two turns, and playing it badly loses.
import { describe, expect, it } from 'vitest'
import { advice, distance, at, forecast, fromSide, isCrewTurn, prepare, setupOf, step, strikes, turnsOf, unitOf, wayOut, type Fight, type State, type Turn } from './index'
import { roll } from './rng'

const SEED = 7
type Player = (s: State) => Turn
function fight(player: Player, seed = SEED): Fight {
  let f = prepare('last-lift', seed)
  while (!f.state.over) f = step(f, player(f.state))
  return f
}
const nearest = (s: State, to: readonly [number, number]) => turnsOf(s).filter((t) => !t.strike).reduce((a, b) => (distance(b.to, to) < distance(a.to, to) ? b : a))
const machine = [3, 2] as const

const waits: Player = (s) => ({ unit: s.acting!, to: at(unitOf(s, s.acting!)) })
const rushes: Player = (s) => { const o = strikes(s, s.acting!, 'machine')[0]; return o ? { unit: s.acting!, to: o.to, strike: { target: 'machine', arm: o.arm, ...(o.parts.includes('right') && { part: 'right' as const }) } } : nearest(s, machine) }
const frontOnly: Player = (s) => {
  const id = s.acting!, o = strikes(s, id).find((k) => k.from === 'front' && (k.target === 'machine' ? k.parts.includes('right') : true))
  return o ? { unit: id, to: o.to, strike: { target: o.target, arm: o.arm, part: o.target === 'machine' ? 'right' : 'core' } } : nearest(s, machine)
}
/** Goes round to the gun side at once, and never looks at the soldier. */
const ignores: Player = (s) => {
  const id = s.acting!, o = strikes(s, id, 'machine').find((k) => k.from === 'right')
  return o ? { unit: id, to: o.to, strike: { target: 'machine', arm: o.arm, part: 'right' } } : nearest(s, [3, 1])
}

describe('the last lift', () => {
  it('can win in two turns by lining up a join from the cannon side', () => {
    const first: Turn = { unit: 'her', to: [1, 3], strike: { target: 'soldier', arm: 'right', part: 'right' } }
    const f = step(prepare('last-lift', SEED), first)
    expect(unitOf(f.state, 'soldier').hp.right).toBe(0)
    const strike = { target: 'machine', arm: 'right', part: 'right' } as const
    const second = { unit: 'hand', to: [3, 1], strike } as const
    expect(forecast(f.state, second)).toMatchObject({ joins: ['her'], cancels: 'cannon', wins: true })
    expect(forecast(f.state, { ...second, strike: { ...strike, hold: ['her'] } })).toMatchObject({ wins: false, parts: [{ now: 2 }] })
    expect(step(f, second).state.over).toEqual({ won: true })
  })

  it('still rewards taking the longer way round the soldier', () => {
    let f = prepare('last-lift', SEED)
    const turn = (t: Turn) => { const before = f; f = step(f, t); return before.state }

    // 1. The rifle, from the soldier's gun side: the arm goes, and her Charge with it.
    const first: Turn & { strike: NonNullable<Turn['strike']> } = { unit: 'her', to: [2, 3], strike: { target: 'soldier', arm: 'right', part: 'right' } }
    expect(forecast(f.state, first)).toMatchObject({ from: 'right', breaks: ['right'], answer: null, parts: [{ part: 'right', was: 8, now: 0 }] })
    turn(first)
    // She comes at the rifle with nothing to shoot, and turns her back on the blade.
    const soldier = unitOf(f.state, 'soldier')
    expect([soldier.x, soldier.z, soldier.face]).toEqual([3, 3, 'W'])
    expect(unitOf(f.state, 'her').hp).toEqual(setupOf(f.state.mission, 'her').hp)

    // 2. The blade, from behind: 21 against a Core of 18. From the front it would have been 7.
    expect(fromSide(soldier, [4, 3])).toBe('back')
    const second: Turn & { strike: NonNullable<Turn['strike']> } = { unit: 'hand', to: [4, 3], strike: { target: 'soldier', arm: 'right', part: 'core', hold: ['her'] } }
    expect(forecast(f.state, second)).toMatchObject({ from: 'back', kneels: true, answer: null })
    turn(second)
    expect(unitOf(f.state, 'soldier').kneels).toBe(true)

    // 3 and 4. Give the blade a clear shot, then let the rifle join.
    turn({ unit: 'her', to: [1, 3] })
    turn({ unit: 'hand', to: [3, 1], strike: { target: 'machine', arm: 'right', part: 'right' } })
    expect(f.state.over).toEqual({ won: true })
    expect(f.turns).toHaveLength(4)
  })

  it.each([['only waits', waits], ['runs at the cannon', rushes], ['only strikes from the front', frontOnly], ['ignores the soldier', ignores]] as const)('is lost by someone who %s', (_, player) => {
    expect(fight(player).state.over).toEqual({ won: false, why: 'count' })
  })

  it('is won by someone who reads the forecast, before the shot', () => {
    const f = fight((s) => advice(s).turn)
    expect(f.state.over).toEqual({ won: true })
    expect(f.turns.length).toBeLessThanOrEqual(4)
  })

  it('can be saved after a poor first turn, and the way out is quick to find', () => {
    let f = step(prepare('last-lift', SEED), { unit: 'her', to: [2, 5], strike: { target: 'machine', arm: 'right', part: 'left' } })
    // The best of three, because other tests share the machine.
    const took = [1, 2, 3].map(() => { const started = process.hrtime.bigint(); expect(wayOut(f.state).won).toBe(true); return Number(process.hrtime.bigint() - started) / 1e6 })
    expect(Math.min(...took)).toBeLessThan(400)
    while (!f.state.over) f = step(f, wayOut(f.state).turn)
    expect(f.state.over).toEqual({ won: true })
  })
  it('gives four turns to anyone who keeps moving', () => {
    let f = prepare('last-lift', SEED)
    while (!f.state.over) f = step(f, turnsOf(f.state).find((t) => !t.strike && distance(t.to, at(unitOf(f.state, t.unit))) === 1)!)
    expect(f.turns).toHaveLength(4)
  })

  it('is fair: random taps almost never win, and good choices mostly do', () => {
    const wins = (good: number, n: number) => {
      let won = 0
      for (let i = 0; i < n; i += 1) {
        const f = fight((s) => {
          if (roll('good', s.turns, 'player', 'choice', i) < good) return advice(s).turn
          const all = turnsOf(s), hits = all.filter((t) => t.strike), pool = hits.length && roll('hit', s.turns, 'player', 'choice', i) < 0.7 ? hits : all
          return pool[Math.floor(roll('any', s.turns, 'player', 'choice', i) * pool.length)]!
        }, i)
        if (f.state.over?.won) won += 1
      }
      return won / n
    }
    const seven = wins(0.7, 120), random = wins(0, 200)
    expect(random).toBeLessThan(0.03)
    expect(seven).toBeGreaterThan(0.45)
    expect(seven).toBeLessThan(0.85)
  })

  it('starts on a crew turn, with the cannon on the strip', () => {
    expect(isCrewTurn(prepare('last-lift', SEED).state)).toBe(true)
  })
})
