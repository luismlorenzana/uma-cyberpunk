// The flamer, the lance and the Marks (docs/rpg/definition.md §8). The other arms are in `rules.test.ts`.
import { describe, expect, it } from 'vitest'
import { ARMS, atMark, begin, chargedStrikes, forecast, groundAt, rigged, SHOCK, strikes, take, unfit, unitOf, weaponOf, weigh, type ArmId, type Mission, type Part, type Rig, type State, type Tile, type Turn, type UnitSetup } from './index'
import { MARKS } from './tuning'

const HP: Record<Part, number> = { core: 30, left: 12, right: 12, legs: 14 }
const rig = (id: string, side: 'crew' | 'foe', at: Tile, more: Partial<UnitSetup> = {}): UnitSetup => ({
  id, side, at, face: side === 'crew' ? 'N' : 'S', hp: HP, arms: { left: null, right: 'rifle' }, charge: 0, move: 4, climb: 1, every: 100, first: side === 'crew' ? 0 : 50, reactions: [], charged: true, ...more,
})
const start = (units: UnitSetup[], more: Partial<Mission> = {}): State => begin({ id: 'test', heights: Array.from({ length: 7 }, () => '0000000'), blocked: [], cover: [], units, counts: [], goal: { kind: 'cancel', count: 'none' }, rewinds: 1, ...more }, 1).state
const with_ = (right: ArmId, at: Tile, more: Partial<UnitSetup> = {}) => rig('a', 'crew', at, { arms: { left: null, right }, ...more })
const hits = (s: State, turn: Turn) => take(s, turn).cues.flatMap((c) => (c.kind === 'hit' ? [[c.target, c.part, c.amount]] : []))
const at = (to: Tile, more: Partial<NonNullable<Turn['strike']>> = {}): Turn => ({ unit: 'a', to, strike: { target: 'x', arm: 'right', ...more } })

describe('the flamer', () => {
  const crowd = () => start([with_('flamer', [3, 5]), rig('x', 'foe', [3, 4]), rig('y', 'foe', [2, 3]), rig('b', 'crew', [4, 3], { first: 10 }), rig('z', 'foe', [1, 3])])
  it('takes the Legs of everybody in front of her, yours too, and lights the floor', () => {
    const s = crowd()
    expect(hits(s, at([3, 5]))).toEqual([['x', 'legs', 6], ['y', 'legs', 6], ['b', 'legs', 9]])
    expect(['3,4', '2,3', '3,3', '4,3'].map((k) => groundAt(take(s, at([3, 5])).state, k.split(',').map(Number) as unknown as Tile))).toEqual(Array(4).fill('fire'))
    expect(forecast(s, at([3, 5]) as never).others.map((o) => o.unit)).toEqual(['y', 'b'])
  })
  it('a Sweep is twice as wide', () => {
    const tiles = (turn: Turn) => Object.keys(take(crowd(), turn).state.ground).length
    expect([tiles(at([3, 5])), tiles(at([3, 5], { charged: true }))]).toEqual([4, 8])
    expect(hits(crowd(), at([3, 5], { charged: true })).map((h) => h[0])).toContain('z')
    expect(chargedStrikes(crowd(), 'a').some((o) => o.target === 'z' && o.to.join() === '3,5')).toBe(true)
  })
  it('can only be aimed at Legs, two tiles off at most, and nobody steps in front of it', () => {
    const s = start([with_('flamer', [3, 6], { move: 0 }), rig('x', 'foe', [3, 4], { hp: { ...HP, legs: 0 } }), rig('y', 'foe', [3, 3]), rig('g', 'foe', [4, 4], { charge: 2, arms: { left: 'shield', right: null }, reactions: ['cover'] })])
    expect(strikes(s, 'a').map((o) => [o.target, o.parts])).toEqual([['g', ['legs']]])
    const covered = start([with_('flamer', [3, 5]), rig('x', 'foe', [3, 4]), rig('g', 'foe', [2, 4], { charge: 2, arms: { left: 'shield', right: null }, reactions: ['cover'] })])
    expect(hits(covered, at([3, 5]))).toEqual([['x', 'legs', 6]])
  })
})

describe('the lance', () => {
  const row = (more: Partial<UnitSetup> = {}) => start([with_('lance', [3, 5], more), rig('x', 'foe', [3, 4]), rig('y', 'foe', [3, 3])])
  it('takes one part each on two foes in a row', () => {
    expect(hits(row(), at([3, 5], { part: 'core' }))).toEqual([['x', 'core', 16], ['y', 'right', 12]])
  })
  it('only along a row, and never on the diagonal', () => {
    const s = start([with_('lance', [3, 5], { move: 0 }), rig('x', 'foe', [4, 4])])
    expect(strikes(s, 'a')).toEqual([])
  })
  it('Run through ends behind them, where nobody can answer', () => {
    const s = start([with_('lance', [3, 5], { charge: 1 }), rig('x', 'foe', [3, 4], { charge: 2, reactions: ['counter'], arms: { left: null, right: 'blade' } }), rig('y', 'foe', [3, 3])])
    expect(forecast(s, at([3, 5], { part: 'core' }) as never).answer).not.toBeNull()
    const turn = at([3, 5], { part: 'core', charged: true }), { state } = take(s, turn)
    expect([[unitOf(state, 'a').x, unitOf(state, 'a').z], forecast(s, turn as never).answer]).toEqual([[3, 2], null])
  })
  it('needs room behind them', () => {
    const s = start([with_('lance', [3, 5]), rig('x', 'foe', [3, 4])], { blocked: [[3, 3]] })
    expect(() => take(s, at([3, 5], { charged: true }))).toThrow('There’s no room behind them.')
    expect(chargedStrikes(s, 'a').some((o) => o.to.join() === '3,5')).toBe(false)
  })
  it('takes both arms, and either one breaking ends it', () => {
    const long: Rig = { core: 'frame', left: null, right: 'lance', legs: 'walkers', back: 'med' }
    expect([unfit(long), unfit({ ...long, left: 'shield' })]).toEqual([null, 'That takes both her arms.'])
    const s = row()
    unitOf(s, 'a').hp.left = 0
    expect(weaponOf(s, 'a', 'right')).toBeNull()
  })
})

describe('Marks', () => {
  const plain: Rig = { core: 'frame', left: 'shield', right: 'rifle', legs: 'walkers', back: 'med' }, base = rig('a', 'crew', [3, 6])
  it('each is about a fifth stronger than the last, and weighs the same', () => {
    for (const m of [2, 3, 4] as const) expect(MARKS[m] / MARKS[(m - 1) as 1 | 2 | 3]).toBeCloseTo(1.2, 1)
    const best: Rig = { ...plain, marks: { core: 2, right: 2 } }
    expect(rigged(base, best).hp).toEqual({ core: 36, left: 12, right: 14, legs: 14 })
    expect(weigh(best)).toEqual(weigh(plain))
    const s = start([{ ...rigged(base, best) }, rig('x', 'foe', [3, 3])])
    expect(hits(s, at([3, 6], { part: 'core' }))).toEqual([['x', 'core', 12]])
  })
  it('foes and the ground keep pace, so a fight is as long as it was', () => {
    const shots = (mark: 1 | 2 | 3 | 4) => { const { power } = ARMS.rifle.weapon!, foe = atMark(rig('x', 'foe', [3, 3]), mark); return Math.ceil(foe.hp.core / Math.round(power * MARKS[mark])) }
    expect(([1, 2, 3, 4] as const).map(shots)).toEqual([3, 3, 3, 3])
    const wet = (mark: 1 | 4) => hits(start([rig('a', 'crew', [3, 6]), rig('x', 'foe', [0, 0])], { mark, floor: { cables: [[3, 5]] } }), { unit: 'a', to: [3, 4] })
    expect([wet(1)[0]![2], wet(4)[0]![2]]).toEqual([SHOCK, Math.round(SHOCK * MARKS[4])])
  })
})
