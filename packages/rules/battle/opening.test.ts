// Her opening, again (docs/rpg/definition.md §5): the lesson never plays twice, and asking for it brings it back once; a later Heroine's
// opening is another set-up, the last lift turned over, with the same answer turned over; and the eighth goal, `cancel`, is the
// opening's alone.
import { describe, expect, it } from 'vitest'
import type { World } from '@luismlorenzana/uma-engine'
import { viewBond } from '@luismlorenzana/uma-engine'
import { forecast, LAST_LIFT, MIRRORED_LIFT, MISSIONS, openingOf, prepare, rpg, step, teaches, unitOf, type RpgState, type Turn } from './index'

describe('a later opening', () => {
  it('is the last lift turned over: the lift on the right, the soldier’s shield on her other arm', () => {
    const w = LAST_LIFT.heights[0]!.length
    expect(MIRRORED_LIFT.heights).toEqual(LAST_LIFT.heights.map((r) => [...r].reverse().join('')))
    expect(MIRRORED_LIFT.blocked).toEqual(LAST_LIFT.blocked.map(([x, z]) => [w - 1 - x, z]))
    const soldier = (m: typeof LAST_LIFT) => m.units.find((u) => u.id === 'soldier')!.arms
    expect(soldier(MIRRORED_LIFT)).toEqual({ left: soldier(LAST_LIFT).right, right: soldier(LAST_LIFT).left })
    expect(MIRRORED_LIFT.counts[0]!.part).toBe('left')
  })
  it('keeps the two-turn answer, turned over', () => {
    const f = step(prepare('last-lift', 7, {}, undefined, undefined, { opening: 'mirrored' }), { unit: 'her', to: [5, 3], strike: { target: 'soldier', arm: 'left', part: 'left' } })
    expect(unitOf(f.state, 'soldier').hp.left).toBe(0)
    const second: Turn & { strike: NonNullable<Turn['strike']> } = { unit: 'hand', to: [3, 1], strike: { target: 'machine', arm: 'left', part: 'left' } }
    expect(forecast(f.state, second)).toMatchObject({ joins: ['her'], cancels: 'cannon', wins: true })
    expect(step(f, second).state.over).toEqual({ won: true })
  })
})

describe('the lesson', () => {
  const world = { random: () => () => 0.4, bond: (her: string) => viewBond(her, { tier: null, bar: 0 }) } as unknown as World
  const fresh = rpg.start(world)
  it('teaches the first opening, then never again, and a later one is turned over', () => {
    expect([teaches(fresh), openingOf(fresh)]).toEqual([true, 'short'])
    const after: RpgState = { ...fresh, won: { 'last-lift': 1 } }
    expect([teaches(after), openingOf(after)]).toEqual([false, 'mirrored'])
  })
  it('comes back when it’s asked for, on the board it teaches on, and goes once that opening’s won', () => {
    const after: RpgState = { ...fresh, won: { 'last-lift': 1 } }
    const asked = rpg.apply(after, { type: 'rpg/lesson', on: true }, world).state
    expect([teaches(asked), openingOf(asked)]).toEqual([true, 'short'])
    expect(rpg.apply(asked, { type: 'rpg/lesson', on: false }, world).state.lesson).toBeUndefined()
    // Win the opening again: the lesson's been shown, and is gone.
    let s = rpg.apply(asked, { type: 'rpg/begin', encounter: 'last-lift', party: ['h1'], terms: { opening: 'short' } }, world).state
    for (const t of [{ unit: 'her', to: [1, 3], strike: { target: 'soldier', arm: 'right', part: 'right' } }, { unit: 'hand', to: [3, 1], strike: { target: 'machine', arm: 'right', part: 'right' } }] as Turn[]) s = rpg.apply(s, { type: 'rpg/turn', turn: t }, world).state
    s = rpg.apply(s, { type: 'rpg/finish' }, world).state
    expect([s.lesson, teaches(s)]).toEqual([undefined, false])
  })
})

it('gives the eighth goal, cancel, to the opening alone', () => {
  expect(Object.values(MISSIONS).filter((m) => m.goal.kind === 'cancel').map((m) => m.id)).toEqual(['last-lift'])
})
