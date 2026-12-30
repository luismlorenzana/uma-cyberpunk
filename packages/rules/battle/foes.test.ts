// Who you fight (docs/foes.md): the ranks, the rank and file, nine peoples' ways, and what becomes of them.
import { describe, expect, it } from 'vitest'
import { begin, coverFor, decoyAt, fateOf, flooded, foeTurn, forecast, groundAt, jobs, joiners, play, reachable, returned, scars, slotOf, smashes, strikes, take, unitOf, WAYS, type ArmId, type Mission, type Part, type State, type Tile, type Turn, type UnitSetup, type Way } from './index'

const HP: Record<Part, number> = { core: 30, left: 12, right: 12, legs: 14 }
const rig = (id: string, side: 'crew' | 'foe', at: Tile, more: Partial<UnitSetup> = {}): UnitSetup => ({
  id, side, at, face: side === 'crew' ? 'N' : 'S', hp: HP, arms: { left: null, right: 'rifle' }, charge: 0, move: 4, climb: 1, every: 100, first: side === 'crew' ? 0 : 50, reactions: [], ...more,
})
const start = (units: UnitSetup[], more: Partial<Mission> = {}): State => begin({ id: 'test', heights: Array.from({ length: 7 }, () => '0000000'), blocked: [], cover: [], units, counts: [], goal: { kind: 'cancel', count: 'none' }, rewinds: 1, ...more }, 1).state
const a = (at: Tile, more: Partial<UnitSetup> = {}) => rig('a', 'crew', at, more)
const b = (at: Tile, more: Partial<UnitSetup> = {}) => rig('b', 'crew', at, { first: 200, ...more })
const x = (at: Tile, more: Partial<UnitSetup> = {}) => rig('x', 'foe', at, more)
const armed = (right: ArmId, left: ArmId | null = null) => ({ left, right })
const spot = (s: State, id: string) => [unitOf(s, id).x, unitOf(s, id).z]
const stay = (s: State): Turn => ({ unit: s.acting!, to: spot(s, s.acting!) as unknown as Tile })
const shoot = (to: Tile, part: Part = 'core', unit = 'a'): Turn & { strike: NonNullable<Turn['strike']> } => ({ unit, to, strike: { target: 'x', arm: 'right', part } })
const lost = (s: State, turn: Turn) => take(s, turn).cues.flatMap((c) => (c.kind === 'hit' ? [c.amount] : []))
/** On to somebody's turn, with everybody before her staying where she is. */
const until = (s: State, id: string) => { let on = s; for (let i = 0; i < 30 && on.acting !== id && !on.over; i += 1) on = play(on, stay(on)).state; return on }

describe('the ninety slots', () => {
  it('reads one as its people, its rank and its way', () => {
    expect(slotOf('arclight.outer.herald-1')).toEqual({ people: 'arclight.outer', rank: 'herald', n: 1, way: 'duel' })
    expect(slotOf('far-meridian.inner.queen')).toEqual({ people: 'far-meridian.inner', rank: 'queen', n: 1, way: 'freeze' })
    for (const bad of ['arclight.outer.herald-4', 'arclight.outer.queen-1', 'arclight.outer.lieutenant', 'nowhere.outer.queen', 'arclight.middle.queen']) expect(slotOf(bad)).toBeNull()
  })
  it('there are ninety of them, in ten peoples with ten ways, the tenth as the book set it (#249)', () => {
    const all = Object.keys(WAYS).flatMap((p) => [`${p}.queen`, ...[1, 2, 3].map((n) => `${p}.herald-${n}`), ...[1, 2, 3, 4, 5].map((n) => `${p}.lieutenant-${n}`)])
    expect([all.length, all.every((s) => slotOf(s)), new Set(Object.values(WAYS).filter(Boolean)).size, Object.values(WAYS).filter((w) => w === null).length]).toEqual([90, true, 10, 0])
  })
})

describe('the rank and file', () => {
  const singer = (id: string, at: Tile, more: Partial<UnitSetup> = {}) => rig(id, 'foe', at, { sings: true, ...more })
  it('earn a Charge more near each other, while their lead voice stands', () => {
    const s = (voice: boolean) => unitOf(until(start([a([0, 6]), singer('y', [3, 0], { first: 20 }), singer('v', [4, 0], { first: 90, ...(voice && { tier: 'voice' as const }) })]), 'y'), 'y').charge
    expect([s(true), s(false)]).toEqual([2, 1])
  })
  it('all lose what they’re holding when any part of her breaks', () => {
    const s = start([a([3, 4]), singer('x', [3, 2], { tier: 'voice', hp: { ...HP, legs: 5 } }), singer('y', [6, 0], { charge: 3 }), rig('z', 'foe', [0, 0], { charge: 3 })])
    const { state } = take(s, shoot([3, 4], 'legs'))
    expect([unitOf(state, 'y').charge, unitOf(state, 'z').charge]).toEqual([0, 3])
  })
  it('a machine does its one order, and never holds a Charge', () => {
    const mute = (runs: UnitSetup['runs'], more: Partial<UnitSetup> = {}) => until(start([a([0, 6], { first: 5 }), rig('y', 'foe', [3, 3], { first: 900 }), x([3, 2], { first: 10, machine: true, move: 2, arms: armed('blade'), ...(runs && { runs }), ...more })]), 'x')
    const guard = mute('guard', { guards: 'y' })
    expect([unitOf(guard, 'x').charge, foeTurn(guard)]).toEqual([0, { unit: 'x', to: [3, 2] }])
    const beat: Tile[] = [[3, 2], [5, 2], [5, 4]]
    expect(foeTurn(mute('march', { beat })).to).toEqual([5, 2])
    const [x1, z1] = foeTurn(mute('shoot')).to
    expect(Math.abs(x1 - 0) + Math.abs(z1 - 6)).toBe(5)
    expect(foeTurn(mute('shoot', { at: [0, 4] })).strike).toMatchObject({ target: 'a' })
  })
})

describe('the ranks', () => {
  it('a Lieutenant remembers: the part you broke is heavier, and something else paid for it', () => {
    const s = take(start([a([3, 6]), x([3, 3], { slot: 'arclight.outer.lieutenant-1', tier: 'lieutenant', retreats: true, hp: { ...HP, right: 5 } })]), shoot([3, 6], 'right')).state
    expect(scars(s)).toEqual({ 'arclight.outer.lieutenant-1': 'right' })
    const back = returned(x([3, 3], { retreats: true }), 'right')
    expect([back.hp, back.retreats]).toEqual([{ ...HP, right: 18, left: 8 }, undefined])
  })
  it('a Herald has one of hers go again, every other turn', () => {
    const s = start([a([0, 6]), rig('h', 'foe', [6, 0], { tier: 'herald', first: 30 }), rig('y', 'foe', [3, 0], { sings: true, first: 10 }), rig('z', 'foe', [6, 1], { sings: true, first: 20 })])
    const hers = until(s, 'h')
    expect(unitOf(hers, 'y').next).toBe(30)
    const after = play(hers, stay(hers)).state
    expect(after.acting).toBe('y')
    // Her second turn's her own, and on the third she does it again.
    let on = after
    const said: boolean[] = []
    while (said.length < 2) { const next = play(on, stay(on)); if (next.state.acting === 'h') said.push(next.cues.some((c) => c.kind === 'conducts')); on = next.state }
    expect(said).toEqual([false, true])
  })
  it('and drops her armour at half her Core: no shield, a step further, and her turns come sooner', () => {
    const s = start([a([3, 6]), x([3, 3], { tier: 'herald', arms: armed('rifle', 'shield'), hp: { ...HP, core: 18 }, first: 100 })])
    const hit = take(s, shoot([3, 6])).state
    expect(unitOf(hit, 'x')).toMatchObject({ hp: { core: 13 }, fast: false })
    const { state, cues } = take({ ...hit, acting: 'a' }, shoot([3, 6]))
    expect(cues.some((c) => c.kind === 'sheds')).toBe(true)
    expect([unitOf(state, 'x').fast, unitOf(state, 'x').hp.left, unitOf(state, 'x').next]).toEqual([true, 0, 60])
    expect(Math.max(...reachable(state, 'x').map((p) => p.path.length - 1))).toBe(5)
  })
  it('bringing her down, or driving her off, is how a fight with one is won', () => {
    const s = (retreats?: true) => take(start([a([3, 6]), x([3, 3], { hp: { ...HP, core: retreats ? 18 : 10 }, ...(retreats && { retreats }) }), rig('y', 'foe', [0, 0])], { goal: { kind: 'beat', unit: 'x' } }), shoot([3, 6])).state.over
    expect([s(), s(true)]).toEqual([{ won: true }, { won: true }])
  })
})

describe('each people’s way', () => {
  const way = (w: Way, more: Partial<UnitSetup> = {}): Partial<UnitSetup> => ({ way: w, ...more })
  it('duel: she picks the nearest, goes only for her, and anybody else’s blow does half', () => {
    const s = until(start([a([3, 6], { first: 60 }), b([3, 4], { first: 70 }), x([3, 1], way('duel', { tier: 'lieutenant', first: 0 })), rig('y', 'foe', [6, 4], way('duel', { first: 5 }))]), 'x')
    expect([s.duel, foeTurn(s).strike?.target]).toEqual([{ by: 'x', whom: 'b' }, 'b'])
    const next = play(s, stay(s)).state
    expect([next.acting, foeTurn(next).strike?.target]).toEqual(['y', 'a'])
    const mine = until(next, 'a')
    expect(lost(mine, shoot([3, 5]))).toEqual([5])
    expect(lost(until(play(mine, stay(mine)).state, 'b'), shoot([3, 4], 'core', 'b'))).toEqual([10])
  })
  it('duel: once that one’s down she picks again', () => {
    const s = start([x([3, 1], way('duel', { first: 0 })), b([3, 4], { first: 70, hp: { ...HP, core: 5 } }), a([0, 6], { first: 60 })])
    const down = play(s, { unit: 'x', to: [3, 1], strike: { target: 'b', arm: 'right', part: 'core' } }).state
    expect(until(down, 'x').duel).toEqual({ by: 'x', whom: 'a' })
  })
  it('seal: every way out is shut but one, the one you’re nearest to first, and it can be broken', () => {
    const exits = [{ id: 'near', tiles: [[0, 6]] as Tile[] }, { id: 'mid', tiles: [[6, 3]] as Tile[] }, { id: 'far', tiles: [[6, 0], [5, 0]] as Tile[] }]
    let s = start([x([3, 0], way('seal', { first: 0, every: 10 })), a([1, 5], { first: 500 })], { exits })
    expect(s.sealed).toEqual(['near'])
    s = play(play(s, stay(s)).state, stay(s)).state
    expect([s.sealed, s.cover.map((c) => c.at)]).toEqual([['near', 'mid'], [[0, 6], [6, 3]]])
    const mine = until(s, 'a')
    expect(smashes(mine, 'a').some((o) => o.prop === 'seal-near-0')).toBe(true)
  })
  it('flood: it rises from her feet, a tile further each time', () => {
    const s = start([x([3, 3], way('flood', { first: 0, every: 10 })), a([0, 6], { first: 500 })])
    expect([flooded(s).length, flooded(play(s, stay(s)).state).length]).toEqual([5, 13])
  })
  it('decoy: the first blow lands on nothing, the forecast says so, and she’s somewhere else', () => {
    const s = start([a([3, 6], { every: 10 }), b([3, 5], { charge: 2, reactions: ['join'] }), x([3, 3], way('decoy', { first: 500 }))]), turn = shoot([3, 6])
    expect(decoyAt(s, unitOf(s, 'x'), [3, 6])).toEqual([3, 1])
    expect(forecast(s, turn)).toMatchObject({ decoy: [3, 1], parts: [], joins: [] })
    const after = play(s, turn).state
    expect([spot(after, 'x'), unitOf(after, 'x').hp.core, unitOf(after, 'b').charge]).toEqual([[3, 1], 30, 2])
    expect(forecast(after, shoot([3, 4])).decoy).toBeNull()
  })
  it('burn: the floor’s alight where she strikes, and it doesn’t touch her', () => {
    const s = start([x([3, 3], way('burn', { first: 0 })), a([3, 5], { first: 60 })], { floor: { lies: { fire: [[3, 3]] } } })
    const { state } = take(s, { unit: 'x', to: [3, 3], strike: { target: 'a', arm: 'right', part: 'core' } })
    expect([groundAt(state, [3, 5]), unitOf(state, 'x').hp.legs]).toEqual(['fire', 14])
  })
  it('shrug: the first break doesn’t take, and the second does', () => {
    const s = start([a([3, 6], { every: 10 }), x([3, 3], way('shrug', { first: 500, charge: 2, hp: { ...HP, right: 8 } }))]), turn = shoot([3, 6], 'right')
    expect(forecast(s, turn)).toMatchObject({ breaks: [], parts: [{ part: 'right', now: 1 }] })
    const once = play(s, turn).state
    expect([unitOf(once, 'x').charge, forecast(once, turn).breaks]).toEqual([2, ['right']])
  })
  it('unseen: only somebody beside her can aim at her, until she strikes', () => {
    const units = [a([3, 6], { back: 'deck' }), x([3, 3], way('unseen', { first: 50, charge: 2 }))], s = start(units)
    expect(strikes(s, 'a').map((o) => Math.abs(o.to[0] - 3) + Math.abs(o.to[1] - 3))).toEqual([])
    expect(strikes(start([a([3, 6], { arms: armed('blade') }), units[1]!]), 'a').length).toBeGreaterThan(0)
    expect([jobs(s, 'a'), joiners(s, 'a', 'x')]).toEqual([[], []])
    const struck = play(play(s, stay(s)).state, { unit: 'x', to: [3, 3], strike: { target: 'a', arm: 'right', part: 'core' } }).state
    expect([unitOf(struck, 'x').hidden, strikes(struck, 'a').length > 0]).toEqual([false, true])
    const quiet = until(play(struck, stay(struck)).state, 'x')
    expect(unitOf(play(quiet, stay(quiet)).state, 'x').hidden).toBe(true)
  })
  it('freeze: a straight run leaves ice, and nobody else can run on it', () => {
    const s = start([x([3, 0], way('freeze', { first: 0 })), a([0, 2], { first: 10 })]), run = play(s, { unit: 'x', to: [3, 3] }).state
    expect([[3, 0], [3, 1], [3, 2], [3, 3]].map((t) => groundAt(run, t as unknown as Tile))).toEqual(['ice', 'ice', 'ice', null])
    expect(reachable(run, 'a').some((p) => p.to.join() === '3,2')).toBe(true)
    expect(reachable(run, 'a').some((p) => p.to.join() === '4,2')).toBe(false)
    expect(groundAt(play(s, { unit: 'x', to: [3, 1] }).state, [3, 0])).toBeNull()
  })
  it('pack: three of them round one of yours strike as one, for nothing, and two don’t', () => {
    const wolf = (id: string, at: Tile, first = 60) => rig(id, 'foe', at, way('pack', { first, arms: armed('blade') }))
    const s = (n: number) => start([a([3, 3], { first: 500, arms: armed('rifle', 'shield') }), wolf('x', [3, 2], 0), ...[wolf('y', [2, 3]), wolf('z', [4, 3])].slice(0, n - 1)])
    const hit = (n: number) => take(s(n), { unit: 'x', to: [3, 2], strike: { target: 'a', arm: 'right', part: 'core' } }).cues.filter((c) => c.kind === 'attack').length
    expect([hit(3), hit(2)]).toEqual([3, 1])
  })
  it('nobody Covers what isn’t there, and a fight without any of this is as it was', () => {
    const s = start([a([3, 6]), x([3, 3])])
    expect([s.duel, s.sealed, coverFor(s, 'a', 'x')]).toEqual([null, [], null])
  })
})

describe('what becomes of them', () => {
  it('a woman of the ten peoples goes home free. Only the Choir itself ends', () => {
    expect([x([0, 0]), x([0, 0], { tier: 'herald' }), x([0, 0], { tier: 'queen' }), x([0, 0], { machine: true })].map(fateOf)).toEqual(['freed', 'freed', 'ends', 'ends'])
  })
})
