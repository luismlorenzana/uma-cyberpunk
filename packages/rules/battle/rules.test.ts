import { describe, expect, it } from 'vitest'
import { aimedAt, begin, flooded, foeTurn, forecast, jobs, play, prepare, reachable, replay, result, rigged, RpgError, step, take, unfit, unitOf, upcoming, weigh, type ArmId, type BackId, type Job, type Mission, type Part, type Rig, type State, type Tile, type Took, type Turn, type UnitSetup } from './index'

const HP: Record<Part, number> = { core: 30, left: 12, right: 12, legs: 14 }
const rig = (id: string, side: 'crew' | 'foe', at: Tile, more: Partial<UnitSetup> = {}): UnitSetup => ({
  id, side, at, face: side === 'crew' ? 'N' : 'S', hp: HP, arms: { left: null, right: 'rifle' }, charge: 0, move: 4, climb: 1, every: 100, first: side === 'crew' ? 0 : 50, reactions: ['join', 'counter'], ...more,
})
const arms = (right: ArmId | null, left: ArmId | null = null) => ({ left, right })
const board = (units: UnitSetup[], more: Partial<Mission> = {}): Mission => ({
  id: 'test', heights: Array.from({ length: 7 }, () => '0000000'), blocked: [], cover: [], units, counts: [], goal: { kind: 'cancel', count: 'none' }, rewinds: 1, ...more,
})
const start = (m: Mission) => begin(m, 1).state
const hits = (s: State, turn: Turn) => take(s, turn).cues.flatMap((c) => (c.kind === 'hit' ? [[c.by, c.target, c.part, c.amount]] : []))
const shoot = (to: Tile, part: Part = 'core'): Turn => ({ unit: 'a', to, strike: { target: 'x', arm: 'right', part } })

describe('where you stand is what you hit (RG2)', () => {
  // The foe looks south from the middle, so her right hand is to the west.
  const s = start(board([rig('a', 'crew', [3, 6]), rig('x', 'foe', [3, 3], { reactions: [] })]))
  const from = (to: Tile, part: Part) => { const m = board([rig('a', 'crew', to), rig('x', 'foe', [3, 3], { reactions: [] })]); return hits(start(m), shoot(to, part)) }
  it('front: any part, in full', () => { for (const p of ['core', 'left', 'right', 'legs'] as const) expect(from([3, 5], p)).toEqual([['strike', 'x', p, 10]]) })
  it('a side: that arm or her Legs, a quarter more', () => {
    expect(from([1, 3], 'right')).toEqual([['strike', 'x', 'right', 12]])
    expect(from([5, 3], 'left')).toEqual([['strike', 'x', 'left', 12]])
    expect(() => from([1, 3], 'core')).toThrow('That part can’t be hit from there.')
  })
  it('behind: her Core or Legs, half as much again', () => {
    expect(from([3, 1], 'core')).toEqual([['strike', 'x', 'core', 15]])
    expect(() => from([3, 1], 'right')).toThrow(RpgError)
  })
  it('a broken arm leaves that side of the Core open', () => {
    const open = structuredClone(s)
    unitOf(open, 'x').hp.right = 0
    expect(hits(open, shoot([1, 4], 'core'))).toEqual([['strike', 'x', 'core', 12]])
  })
})

describe('what changes a hit', () => {
  const one = (at: Tile, foe: Partial<UnitSetup>, more: Partial<Mission> = {}) => hits(start(board([rig('a', 'crew', at), rig('x', 'foe', [3, 3], { reactions: [], ...foe })], more)), shoot(at))
  it('a shield halves the front, never the back', () => {
    expect(one([3, 5], { arms: arms('rifle', 'shield') })).toEqual([['strike', 'x', 'core', 5]])
    expect(one([3, 1], { arms: arms('rifle', 'shield') })).toEqual([['strike', 'x', 'core', 15]])
  })
  it('height adds a quarter a level, up to half, and below takes one away', () => {
    const at = (row: number, h: string) => ({ heights: Array.from({ length: 7 }, (_, z) => (z === row ? h.repeat(7) : '1111111')) })
    expect(one([3, 5], {}, at(5, '2'))[0]![3]).toBe(12)
    expect(one([3, 5], {}, at(5, '3'))[0]![3]).toBe(15)
    expect(one([3, 5], {}, at(5, '0'))[0]![3]).toBe(7)
  })
  it('cover beside her takes half, and goes when it’s spent', () => {
    const cover = [{ id: 'crate', at: [3, 4] as Tile, hp: 10 }]
    let s = start(board([rig('a', 'crew', [3, 6]), rig('x', 'foe', [3, 3], { reactions: [], first: 999 })], { cover }))
    expect(hits(s, shoot([3, 6]))).toEqual([['strike', 'x', 'core', 5]])
    s = play(play(s, shoot([3, 6])).state, shoot([3, 6])).state
    expect(s.cover).toEqual([])
    expect(hits(s, shoot([3, 6]))).toEqual([['strike', 'x', 'core', 10]])
  })
  it('a machine gun hits every part she shows', () => {
    const s = start(board([rig('a', 'crew', [3, 5], { arms: arms('machine-gun') }), rig('x', 'foe', [3, 3], { reactions: [] })]))
    expect(hits(s, { unit: 'a', to: [3, 5], strike: { target: 'x', arm: 'right' } }).map((h) => h[3])).toEqual([5, 5, 5, 5])
  })
})

describe('Charge (RG4, RG6, RG7)', () => {
  it('earns one a turn, one more for holding, three at most', () => {
    let s = start(board([rig('a', 'crew', [3, 6]), rig('x', 'foe', [0, 0], { first: 999 })]))
    expect(unitOf(s, 'a').charge).toBe(1)
    s = play(s, { unit: 'a', to: [3, 5] }).state
    expect(unitOf(s, 'a').charge).toBe(3)
    expect(unitOf(play(s, { unit: 'a', to: [3, 5] }).state, 'a').charge).toBe(3)
  })
  it('holding on the spot brings her next turn sooner', () => {
    const s = start(board([rig('a', 'crew', [3, 6]), rig('x', 'foe', [0, 0], { first: 999 })]))
    expect(unitOf(take(s, { unit: 'a', to: [3, 6] }).state, 'a').next).toBe(75)
    expect(unitOf(take(s, { unit: 'a', to: [3, 5] }).state, 'a').next).toBe(100)
  })
  it('answers from the front for one Charge, never from behind, and not once a part breaks', () => {
    const foe = (more: Partial<UnitSetup>) => start(board([rig('a', 'crew', [3, 5]), rig('x', 'foe', [3, 3], { charge: 1, ...more })]))
    expect(forecast(foe({}), shoot([3, 5]) as never).answer).toMatchObject({ parts: [{ part: 'right', was: 12, now: 2 }] })
    expect(forecast(foe({ face: 'N' }), shoot([3, 5]) as never).answer).toBeNull()
    const weak = foe({ hp: { ...HP, legs: 5 } }), after = take(weak, shoot([3, 5], 'legs'))
    expect(after.cues).toContainEqual({ kind: 'charge', unit: 'x', now: 0, why: 'spilled' })
    expect(unitOf(after.state, 'a').hp).toEqual(HP)
  })
  it('a crewmate joins from her own side for half, unless asked to hold', () => {
    const s = start(board([rig('a', 'crew', [3, 5]), rig('b', 'crew', [3, 1], { charge: 1, first: 60 }), rig('x', 'foe', [3, 3], { reactions: [] })]))
    expect(hits(s, shoot([3, 5]))).toEqual([['strike', 'x', 'core', 10], ['join', 'x', 'core', 7]])
    expect(hits(s, { ...shoot([3, 5]), strike: { target: 'x', arm: 'right', part: 'core', hold: ['b'] } })).toHaveLength(1)
    expect(unitOf(take(s, shoot([3, 5])).state, 'b').charge).toBe(0)
  })
})

describe('charged moves (§4)', () => {
  const knows = { charged: true } as const
  it('a lunge goes two tiles further in a line, past whoever would have stopped her', () => {
    const s = start(board([rig('a', 'crew', [0, 3], { ...knows, move: 2, arms: arms('blade') }), rig('w', 'foe', [2, 2], { reactions: [] }), rig('x', 'foe', [5, 3], { face: 'W', reactions: [] })]))
    const lunge: Turn = { unit: 'a', to: [4, 3], strike: { target: 'x', arm: 'right', part: 'core', charged: true } }
    expect(reachable(s, 'a').map((p) => p.to.join())).not.toContain('4,3')
    expect(hits(s, lunge)).toEqual([['strike', 'x', 'core', 14]])
    expect(unitOf(take(s, lunge).state, 'a').charge).toBe(0)
    expect(() => take(s, { ...lunge, strike: { target: 'x', arm: 'right', part: 'core' } })).toThrow('She can’t get there.')
  })
  it('a pin keeps her where she is for one turn', () => {
    const s = start(board([rig('a', 'crew', [3, 6], knows), rig('x', 'foe', [3, 3], { reactions: [] })]))
    const after = play(s, { ...shoot([3, 6]), strike: { target: 'x', arm: 'right', part: 'core', charged: true } }).state
    expect([after.acting, reachable(after, 'x').length]).toEqual(['x', 1])
    expect(unitOf(play(after, { unit: 'x', to: [3, 3] }).state, 'x').pinned).toBe(false)
  })
  it('a hose hits whoever stands beside her too', () => {
    const s = start(board([rig('a', 'crew', [3, 5], { ...knows, arms: arms('machine-gun') }), rig('x', 'foe', [3, 3], { reactions: [] }), rig('y', 'foe', [4, 3], { reactions: [] })]))
    const hose = (charged?: true): Turn => ({ unit: 'a', to: [3, 5], strike: { target: 'x', arm: 'right', ...(charged && { charged }) } })
    expect(new Set(hits(s, hose()).map((h) => h[1]))).toEqual(new Set(['x']))
    expect(new Set(hits(s, hose(true)).map((h) => h[1]))).toEqual(new Set(['x', 'y']))
  })
  it('needs a Charge, and to have been taught', () => {
    const turn: Turn = { ...shoot([3, 6]), strike: { target: 'x', arm: 'right', charged: true } }, foe = rig('x', 'foe', [3, 3])
    expect(() => take(start(board([rig('a', 'crew', [3, 6]), foe])), turn)).toThrow('She hasn’t the Charge for that.')
    const spent = start(board([rig('a', 'crew', [3, 6], knows), foe]))
    unitOf(spent, 'a').charge = 0
    expect(() => take(spent, turn)).toThrow('She hasn’t the Charge for that.')
  })
})

describe('Cover (RG6)', () => {
  const guard = (more: Partial<UnitSetup> = {}) => rig('g', 'crew', [4, 3], { arms: arms('rifle', 'shield'), reactions: ['cover'], charge: 1, first: 60, ...more })
  const foe = rig('x', 'foe', [3, 0], { arms: arms('rifle'), first: 0 }), hers = rig('a', 'crew', [3, 3], { first: 50, reactions: [] })
  const struck = (g: UnitSetup) => take(start(board([foe, hers, g])), { unit: 'x', to: [3, 0], strike: { target: 'a', arm: 'right', part: 'core' } })
  it('steps in front of the crewmate beside her and takes it on the shield', () => {
    const { state, cues } = struck(guard())
    expect(cues).toContainEqual({ kind: 'cover', unit: 'g', whom: 'a' })
    expect([unitOf(state, 'a').hp.core, unitOf(state, 'g').hp.core, unitOf(state, 'g').charge]).toEqual([30, 25, 0])
    // Worth talking about only when it would have broken something.
    expect(state.happened).toEqual([])
    const thin = take(start(board([foe, { ...hers, hp: { ...HP, core: 9 } }, guard()])), { unit: 'x', to: [3, 0], strike: { target: 'a', arm: 'right', part: 'core' } }).state
    expect(thin.happened).toEqual([{ kind: 'covered', by: 'g', whom: 'a' }])
  })
  it('not without a Charge, a shield, or being beside her', () => {
    for (const g of [guard({ charge: 0 }), guard({ arms: arms('rifle') }), guard({ at: [5, 3] })]) expect(unitOf(struck(g).state, 'a').hp.core).toBe(20)
  })
})

describe('a Collar (§7)', () => {
  const held = (more: Partial<UnitSetup> = {}) => rig('c', 'foe', [2, 3], { face: 'E', arms: arms('loader'), first: 50, reactions: [], collar: { march: 2, route: [[2, 3], [3, 3], [4, 3], [5, 3], [6, 3]] }, ...more })
  const foe = rig('x', 'foe', [6, 6], { first: 500, reactions: [] })
  const rescue = (units: UnitSetup[]) => start(board(units, { goal: { kind: 'rescue', unit: 'c', exit: [[0, 3]] } }))
  const open: Turn = { unit: 'a', to: [1, 3], open: 'c' }
  it('marches her two tiles a turn, and she strikes whoever stands in the way', () => {
    let s = play(rescue([rig('a', 'crew', [0, 0]), held(), foe]), { unit: 'a', to: [0, 0] }).state
    expect(foeTurn(s)).toEqual({ unit: 'c', to: [4, 3], face: 'E' })
    s = play(rescue([rig('a', 'crew', [4, 0]), held(), foe]), { unit: 'a', to: [4, 3] }).state
    expect(foeTurn(s)).toEqual({ unit: 'c', to: [3, 3], strike: { target: 'a', arm: 'right' } })
  })
  it('stops her behind one of her own guards too', () => {
    const s = play(rescue([rig('a', 'crew', [0, 0]), held(), rig('x', 'foe', [4, 3], { first: 500 })]), { unit: 'a', to: [0, 0] }).state
    expect(foeTurn(s)).toMatchObject({ to: [3, 3] })
  })
  it('loses her at the end of the route', () => {
    let s = rescue([rig('a', 'crew', [0, 0]), held(), foe])
    while (!s.over) s = play(s, s.acting === 'a' ? { unit: 'a', to: [0, 0] } : foeTurn(s)).state
    expect(s.over).toEqual({ won: false, why: 'taken' })
  })
  it('never lets her Core be struck, and nobody joins in on her', () => {
    const s = rescue([rig('a', 'crew', [2, 5]), rig('b', 'crew', [2, 1], { charge: 1, first: 60 }), held(), foe])
    expect(() => take(s, { unit: 'a', to: [2, 5], strike: { target: 'c', arm: 'right', part: 'core' } })).toThrow(RpgError)
    expect(hits(s, { unit: 'a', to: [2, 5], strike: { target: 'c', arm: 'right', part: 'right' } })).toEqual([['strike', 'c', 'right', 12]])
  })
  it('opens from behind her for two Charge, and from nowhere else', () => {
    expect(() => take(rescue([rig('a', 'crew', [0, 3]), held(), foe]), open)).toThrow('from behind her')
    expect(() => take(rescue([rig('a', 'crew', [2, 5], { charge: 1 }), held(), foe]), { unit: 'a', to: [2, 4], open: 'c' })).toThrow('from behind her')
    const { state } = play(rescue([rig('a', 'crew', [0, 3], { charge: 1 }), held(), foe]), open)
    expect([unitOf(state, 'c').held, unitOf(state, 'a').charge, state.acting]).toEqual([false, 0, 'c'])
  })
  it('freed, she carries nothing, and she wins it by walking out', () => {
    let s = play(rescue([rig('a', 'crew', [0, 3], { charge: 1 }), held(), foe]), open).state
    expect(() => take(s, { unit: 'c', to: [2, 3], strike: { target: 'x', arm: 'right' } })).toThrow('nothing to strike with')
    s = play(s, { unit: 'c', to: [0, 3] }).state
    expect(s.over).toEqual({ won: true })
  })
  it('is over the moment nobody’s left to stop her, and lost if she’s hurt', () => {
    const s = play(rescue([rig('a', 'crew', [0, 3], { charge: 1 }), held(), foe]), open).state
    const clear = structuredClone(s)
    unitOf(clear, 'x').kneels = true
    expect(play(clear, { unit: 'c', to: [2, 3] }).state.over).toEqual({ won: true })
    const weak = structuredClone(s)
    unitOf(weak, 'c').hp.core = 5; weak.acting = 'x'
    expect(play(weak, { unit: 'x', to: [6, 3], strike: { target: 'c', arm: 'right', part: 'core' } }).state.over).toEqual({ won: false, why: 'hurt' })
  })
  it('somebody still on her way can’t be struck or stood in for, and counts as somebody who’d stop her', () => {
    const late = rig('y', 'foe', [4, 1], { first: 60, arrives: true }), base = board([rig('a', 'crew', [0, 3], { charge: 1 }), held(), foe, late], { goal: { kind: 'rescue', unit: 'c', exit: [[0, 0]] } })
    let s = start(base)
    expect(() => take(s, { unit: 'a', to: [0, 1], strike: { target: 'y', arm: 'right' } })).toThrow('nobody to strike')
    unitOf(s, 'x').kneels = true
    s = play(s, open).state
    expect(s.over).toBeNull()
    const next = play(s, { unit: 'c', to: [2, 3] })
    expect(next.cues).toContainEqual({ kind: 'arrive', unit: 'y', at: [4, 1] })
    expect(unitOf(next.state, 'y').here).toBe(true)
  })
  it('picks up whatever she stops on', () => {
    const s = start(board([rig('a', 'crew', [0, 0]), rig('x', 'foe', [6, 6])], { prizes: [{ id: 'legs/runners', at: [1, 0] }] }))
    const got = play(s, { unit: 'a', to: [1, 0] })
    expect(got.state.found).toEqual(['legs/runners'])
    expect(got.cues).toContainEqual({ kind: 'prize', unit: 'a', prize: 'legs/runners' })
  })
})

describe('pushing (§4)', () => {
  const maul = { charged: true, arms: arms('maul') } as const, still = { reactions: [], face: 'W' } as const
  const launch: Turn = { unit: 'a', to: [1, 3], strike: { target: 'x', arm: 'right', part: 'legs', charged: true } }
  const shove = (units: UnitSetup[], more: Partial<Mission> = {}) => take(start(board([rig('a', 'crew', [1, 3], maul), ...units], more)), launch)
  it('a maul launches her two tiles, straight away from it', () => {
    const { state, cues } = shove([rig('x', 'foe', [2, 3], still)])
    expect(cues).toContainEqual({ kind: 'push', unit: 'x', by: 'a', path: [[2, 3], [3, 3], [4, 3]], fell: 0, into: null })
    expect([unitOf(state, 'x').x, unitOf(state, 'x').hp.legs]).toEqual([4, 2])
  })
  it('hits only Legs or Core', () => { expect(() => take(start(board([rig('a', 'crew', [1, 3], maul), rig('x', 'foe', [2, 3], { ...still, face: 'W' })])), { ...launch, strike: { target: 'x', arm: 'right', part: 'left' } })).toThrow('That part can’t be hit') })
  it('off a ledge is six to the Legs a level, and a step up stops her', () => {
    const ledge = Array.from({ length: 7 }, () => '1110000'), step = Array.from({ length: 7 }, () => '0001111')
    const tough = { ...still, hp: { ...HP, legs: 40 } }
    expect(unitOf(shove([rig('x', 'foe', [2, 3], tough)], { heights: ledge }).state, 'x').hp.legs).toBe(40 - 12 - 6)
    expect(unitOf(shove([rig('x', 'foe', [2, 3], tough)], { heights: step }).state, 'x').x).toBe(2)
  })
  it('into somebody is four to both, and nobody shoves a machine', () => {
    const tough = { ...still, hp: { ...HP, legs: 40 } }, { state } = shove([rig('x', 'foe', [2, 3], tough), rig('y', 'foe', [3, 3], still)])
    expect([unitOf(state, 'x').hp.legs, unitOf(state, 'y').hp.legs, unitOf(state, 'x').x]).toEqual([40 - 12 - 4, 10, 2])
    expect(shove([rig('x', 'foe', [2, 3], { ...tough, fixed: true })]).cues.some((c) => c.kind === 'push')).toBe(false)
  })
  it('a scattergun hits two parts next to each other', () => {
    const s = start(board([rig('a', 'crew', [3, 5], { arms: arms('scattergun') }), rig('x', 'foe', [3, 3], { reactions: [] })]))
    expect(hits(s, shoot([3, 5], 'right'))).toEqual([['strike', 'x', 'right', 8], ['strike', 'x', 'core', 8]])
  })
})

describe('holding on (§6)', () => {
  const gate = rig('g', 'crew', [0, 3], { fixed: true, hp: { core: 20, left: 0, right: 0, legs: 0 }, arms: arms(null), reactions: [] })
  const gun = rig('x', 'foe', [5, 3], { face: 'W', arms: arms('cannon'), reactions: [] })
  const hold = (units: UnitSetup[], more: Partial<Mission> = {}) => start(board([gate, ...units], { goal: { kind: 'hold', unit: 'g', until: 250 }, counts: [{ id: 'shot', unit: 'x', part: 'right', at: 120, tiles: [], line: 6, power: 20 }], orders: 1, ...more }))
  const wait = (s: State): State => play(s, { unit: s.acting!, to: [unitOf(s, s.acting!).x, unitOf(s, s.acting!).z] }).state
  const until = (s: State, time: number) => { while (!s.over && s.time < time) s = wait(s); return s }
  it('is won when the time’s up and lost when it falls', () => {
    expect(until(hold([rig('a', 'crew', [3, 6]), gun], { counts: [] }), 900).over).toEqual({ won: true })
    expect(until(hold([rig('a', 'crew', [3, 6]), gun]), 900).over).toEqual({ won: false, why: 'fell' })
  })
  it('a line goes where she looks. She doesn’t walk or turn while she’s aiming, and a push takes it with her', () => {
    const s = hold([rig('a', 'crew', [5, 6], { charged: true, arms: arms('maul') }), gun])
    expect(aimedAt(s, 'shot')).toEqual([[4, 3], [3, 3], [2, 3], [1, 3], [0, 3]])
    expect(reachable(s, 'x')).toHaveLength(1)
    const shoved = play(s, { unit: 'a', to: [5, 4], strike: { target: 'x', arm: 'right', part: 'legs', charged: true } }).state
    expect(aimedAt(shoved, 'shot')).toEqual([[4, 1], [3, 1], [2, 1], [1, 1], [0, 1]])
    expect(unitOf(wait(shoved), 'x').face).toBe('W')
    expect(until(shoved, 900).over).toEqual({ won: true })
  })
  it('the forecast says when a shove spoils the shot, and when breaking the arm ends it', () => {
    const at4 = (part: Part, hp = HP) => forecast(hold([rig('a', 'crew', [5, 6], { charged: true, arms: arms('maul') }), { ...gun, hp }]), { unit: 'a', to: [5, 4], strike: { target: 'x', arm: 'right', part, charged: true } })
    expect(at4('legs')).toMatchObject({ spares: 'shot', cancels: null, pushes: { tiles: 2, fell: 0, into: null } })
    const s = hold([rig('a', 'crew', [5, 1], { arms: arms('blade') }), { ...gun, hp: { ...HP, right: 5 } }])
    expect(forecast(s, { unit: 'a', to: [5, 2], strike: { target: 'x', arm: 'right', part: 'right' } })).toMatchObject({ spares: null, cancels: 'shot' })
  })
  it('hits whoever’s in the way, whichever side she’s on', () => {
    const s = until(hold([rig('a', 'crew', [3, 3], { reactions: [] }), rig('y', 'foe', [2, 3], { reactions: [], first: 990 }), gun], { goal: { kind: 'hold', unit: 'g', until: 900 } }), 120)
    expect([unitOf(s, 'a').hp.core, unitOf(s, 'y').hp.core]).toEqual([10, 10])
  })
  it('floods once, and the cable makes the water live for a round', () => {
    const water: Tile[] = [[3, 3], [4, 3], [5, 3]]
    let s = hold([rig('a', 'crew', [3, 5], { charge: 2 }), gun], { counts: [], changes: [{ id: 'w', at: 40, flood: water }], switches: [{ id: 'cable', at: [3, 4], cost: 1, does: 'live' }], blocked: [[3, 4]] })
    expect(() => take(s, { unit: 'a', to: [3, 5], use: 'cable' })).toThrow('She can’t throw that')
    s = wait(wait(s))
    expect([flooded(s).length, s.acting]).toEqual([3, 'a'])
    const { state, cues } = take(s, { unit: 'a', to: [3, 5], use: 'cable' })
    expect(cues).toContainEqual({ kind: 'use', unit: 'a', what: 'cable' })
    expect(unitOf(state, 'x').hp.core).toBe(24)
    expect(() => take({ ...state, acting: 'a' }, { unit: 'a', to: [3, 5], use: 'cable' })).toThrow('She can’t throw that')
  })
  it('a crane’s load lands on whoever’s under it, and stays wherever nobody is', () => {
    const s = hold([rig('a', 'crew', [3, 5]), gun], { counts: [], switches: [{ id: 'crane', at: [3, 6], cost: 1, does: 'drop', tiles: [[5, 3], [5, 4]] }], blocked: [[3, 6]] })
    const { state } = take(s, { unit: 'a', to: [3, 5], use: 'crane' })
    expect(unitOf(state, 'x').hp.core).toBe(16)
    expect(state.dropped).toEqual([[5, 4]])
  })
})

describe('a rig (§8)', () => {
  const base = rig('a', 'crew', [3, 5]), plain: Rig = { core: 'frame', left: null, right: 'rifle', legs: 'walkers', back: 'deck' }
  it('is as heavy as its parts, and its weight decides how she moves', () => {
    expect(weigh(plain)).toEqual({ weight: 10, class: 'medium', over: false })
    const light = rigged(base, { ...plain, core: 'light' }), heavy = rigged(base, { ...plain, core: 'plated', left: 'shield' })
    expect([light.move, light.every, light.climb, light.steady]).toEqual([5, 90, 2, undefined])
    expect([heavy.move, heavy.every, heavy.steady, heavy.bulky]).toEqual([3, 112, true, true])
    expect([light.hp.core, heavy.hp.core]).toEqual([24, 40])
  })
  it('can’t be more than she can carry, or go out with nothing to strike with', () => {
    expect(unfit({ ...plain, core: 'plated', left: 'maul', back: 'launcher' })).toBe('That’s more than she can carry.')
    expect(unfit({ ...plain, right: 'shield' })).toBe('She’d have nothing to strike with.')
    expect(unfit(plain)).toBeNull()
    expect(() => prepare('dry-lock', 1, { her: { core: 'plated', legs: 'anchors' } })).toThrow('more than she can carry')
    expect(() => prepare('last-lift', 1, { her: { core: 'light' } })).toThrow('has no bench')
  })
  it('anchors can’t be shoved, and shoot a tile further', () => {
    const s = start(board([rigged(base, { ...plain, legs: 'anchors' }), rig('x', 'foe', [3, 0], { reactions: [] })]))
    expect(hits(s, shoot([3, 5]))).toHaveLength(1)
    expect(() => take(start(board([rigged(base, plain), rig('x', 'foe', [3, 0], { reactions: [] })])), shoot([3, 5]))).toThrow('can’t reach')
    const held = take(start(board([rig('m', 'foe', [3, 4], { first: 0, charged: true, arms: arms('maul'), reactions: [] }), { ...rigged(base, { ...plain, legs: 'anchors' }), first: 50, reactions: [] }])), { unit: 'm', to: [3, 4], strike: { target: 'a', arm: 'right', part: 'legs', charged: true } })
    expect([unitOf(held.state, 'a').x, unitOf(held.state, 'a').z]).toEqual([3, 5])
  })
  it('hovers don’t feel live water, and a reactor starts with a Charge more', () => {
    const wet = { changes: [{ id: 'w', at: 1, flood: [[3, 5], [3, 4], [4, 5], [5, 5], [5, 6]] as Tile[] }], switches: [{ id: 'cable', at: [6, 6] as Tile, cost: 0, does: 'live' as const }] }
    const s = start(board([rig('b', 'crew', [6, 5], { charge: 1, first: 10 }), { ...rigged(base, { ...plain, legs: 'hovers' }), first: 50 }, { ...rigged({ ...base, id: 'c', at: [3, 4] }, plain), first: 60 }, rig('x', 'foe', [0, 0], { first: 90 })], wet))
    const { state } = take(s, { unit: 'b', to: [6, 5], use: 'cable' })
    expect([unitOf(state, 'a').hp.core, unitOf(state, 'c').hp.core]).toEqual([30, 24])
    expect(rigged(base, { ...plain, core: 'reactor' }).charge).toBe(base.charge + 1)
  })
  it('a heavy rig’s first Cover is free, and only the first', () => {
    const heavy = { ...rigged({ ...base, id: 'g', at: [4, 3] }, { ...plain, core: 'plated', left: 'shield' }), charge: 0, reactions: ['cover'] as const, first: 90 }
    const s = start(board([rig('x', 'foe', [3, 0], { first: 0 }), rig('y', 'foe', [2, 0], { first: 1 }), rig('a', 'crew', [3, 3], { first: 80, reactions: [] }), heavy]))
    const hit1 = play(s, { unit: 'x', to: [3, 0], strike: { target: 'a', arm: 'right', part: 'core' } })
    expect(hit1.cues).toContainEqual({ kind: 'cover', unit: 'g', whom: 'a' })
    expect(play(hit1.state, { unit: 'y', to: [2, 0], strike: { target: 'a', arm: 'right', part: 'core' } }).cues.some((c) => c.kind === 'cover')).toBe(false)
  })
})

describe('jobs (§8: the unit on her back)', () => {
  const crew = (back: BackId, more: Partial<UnitSetup> = {}) => ({ ...rigged(rig('a', 'crew', [3, 5]), { core: 'frame', left: null, right: 'rifle', legs: 'walkers', back }), charge: 1, ...more })
  const foe = (at: Tile, more: Partial<UnitSetup> = {}) => rig('x', 'foe', at, { reactions: [], charge: 2, ...more })
  const does = (s: State, job: Job): Took => take(s, { unit: 'a', to: [3, 5], job })
  it('a bulwark puts up a wall that takes what it stops', () => {
    const s = start(board([crew('bulwark'), foe([3, 1])])), up = does(s, { kind: 'wall', at: [3, 4] }).state
    expect(up.cover).toEqual([{ id: 'wall-0', hp: 10, at: [3, 4] }])
    const shot = take({ ...up, acting: 'x' }, { unit: 'x', to: [3, 1], strike: { target: 'a', arm: 'right', part: 'core' } })
    expect(unitOf(shot.state, 'a').hp.core).toBe(25)
    expect(() => does(up, { kind: 'wall', at: [3, 4] })).toThrow()
  })
  it('a launcher reaches over everything, hits everyone, and has three', () => {
    let s = start(board([crew('launcher', { first: 0 }), rig('b', 'crew', [3, 1], { first: 80 }), foe([3, 2], { first: 900 })]))
    const { state, cues } = does(s, { kind: 'shell', at: [3, 2] })
    expect(cues.filter((c) => c.kind === 'hit').map((c) => c.kind === 'hit' && [c.target, c.part, c.amount])).toEqual([['b', 'legs', 6], ['b', 'core', 6], ['x', 'legs', 6], ['x', 'core', 6]])
    expect(unitOf(state, 'a').shells).toBe(2)
    s = structuredClone(s); unitOf(s, 'a').shells = 0
    expect(() => does(s, { kind: 'shell', at: [3, 2] })).toThrow('She can’t do that')
  })
  it('a deck jams from four tiles off, and throws a switch from there too', () => {
    const more = { switches: [{ id: 'crane', at: [6, 4] as Tile, cost: 1, does: 'drop' as const, tiles: [[0, 0]] as Tile[] }] }
    const s = start(board([crew('deck'), foe([3, 1])], more))
    expect(unitOf(does(s, { kind: 'jam', unit: 'x' }).state, 'x').charge).toBe(0)
    expect(take(s, { unit: 'a', to: [3, 5], use: 'crane' }).state.used).toEqual(['crane'])
    expect(() => take(start(board([crew('med'), foe([3, 1])], more)), { unit: 'a', to: [3, 5], use: 'crane' })).toThrow('can’t throw')
  })
  it('a medic mends a broken arm, and stands somebody up at a quarter', () => {
    const s = start(board([crew('med', { charge: 1 }), rig('b', 'crew', [3, 4], { first: 80 }), foe([0, 0])]))
    unitOf(s, 'b').hp.right = 0
    const mended = does(s, { kind: 'mend', unit: 'b', part: 'right' }).state
    expect(unitOf(mended, 'b').hp.right).toBe(10)
    Object.assign(unitOf(s, 'b'), { kneels: true, hp: { ...HP, core: 0 } })
    const { state } = does(s, { kind: 'raise', unit: 'b' })
    expect([unitOf(state, 'b').kneels, unitOf(state, 'b').hp.core, unitOf(state, 'a').charge]).toEqual([false, 8, 0])
    expect(state.happened).toEqual([{ kind: 'raised', by: 'a', whom: 'b' }])
  })
  it('lists only what she can do from there', () => {
    const s = start(board([crew('med'), rig('b', 'crew', [3, 4], { first: 80 }), foe([3, 1])]))
    expect(jobs(s, 'a')).toEqual([])
    unitOf(s, 'b').hp.legs = 3
    expect(jobs(s, 'a')).toEqual([{ kind: 'mend', unit: 'b', part: 'legs' }])
  })
})

describe('the Captain’s Orders (§12)', () => {
  const s = () => start(board([rig('a', 'crew', [3, 6]), rig('b', 'crew', [1, 6], { first: 80 }), rig('x', 'foe', [3, 0], { first: 20, arms: arms('cannon') })], { orders: 1, counts: [{ id: 'none', unit: 'x', part: 'right', at: 90, tiles: [] }] }))
  const stay = { unit: 'a', to: [3, 6] as Tile }
  it('“Go now” brings a crewmate’s turn to the front', () => {
    expect(play(s(), stay).state.acting).toBe('x')
    expect(play(s(), { ...stay, orders: [{ kind: 'go-now', unit: 'b' }] }).state.acting).toBe('b')
  })
  it('“Hold that thought” gives a big attack another round', () => { expect(take(s(), { ...stay, orders: [{ kind: 'hold-that-thought', count: 'none' }] }).state.counts).toEqual([{ id: 'none', at: 190 }]) })
  it('there are only so many, and they’re for your own', () => {
    const twice = [{ kind: 'go-now', unit: 'b' }, { kind: 'hold-that-thought', count: 'none' }] as const
    expect(() => take(s(), { ...stay, orders: twice })).toThrow('no Orders left')
    expect(() => take(s(), { ...stay, orders: [{ kind: 'go-now', unit: 'x' }] })).toThrow('She can’t go now.')
  })
})

describe('moving', () => {
  it('stops beside a foe on her feet, and won’t climb two levels', () => {
    const s = start(board([rig('a', 'crew', [3, 5]), rig('x', 'foe', [3, 3])], { heights: ['0000000', '0000000', '0000000', '0000000', '0000000', '0200000', '0000000'] }))
    const to = reachable(s, 'a').map((p) => p.to.join())
    expect(to).toContain('2,3')
    expect(to).not.toContain('2,2')
    expect(to).not.toContain('1,5')
  })
  it('nobody stands on a kneeling Heroine, and a foe who kneels is gone', () => {
    const s = start(board([rig('a', 'crew', [3, 6]), rig('b', 'crew', [2, 5], { first: 60 }), rig('x', 'foe', [4, 5]), rig('y', 'foe', [0, 0])]))
    for (const id of ['b', 'x']) unitOf(s, id).kneels = true
    const to = reachable(s, 'a').map((p) => p.to.join())
    expect(to).not.toContain('2,5')
    expect(to).toContain('4,5')
  })
  it('broken Legs leave one level step, and a later turn', () => {
    const s = start(board([rig('a', 'crew', [3, 6], { hp: { ...HP, legs: 0 } }), rig('x', 'foe', [0, 0])]))
    expect(reachable(s, 'a')).toHaveLength(4)
    expect(unitOf(take(s, { unit: 'a', to: [3, 5] }).state, 'a').next).toBe(125)
  })
  it('refuses what the board won’t allow, and changes nothing', () => {
    const s = start(board([rig('a', 'crew', [3, 6]), rig('x', 'foe', [3, 0])])), before = JSON.stringify(s)
    expect(() => play(s, { unit: 'x', to: [3, 1] })).toThrow('It isn’t her turn.')
    expect(() => play(s, { unit: 'a', to: [3, 0] })).toThrow('She can’t get there.')
    expect(() => play(s, shoot([3, 6]))).toThrow('She can’t reach from there.')
    expect(JSON.stringify(s)).toBe(before)
  })
})

describe('a whole fight', () => {
  const lesson: Turn[] = [
    { unit: 'her', to: [2, 3], strike: { target: 'soldier', arm: 'right', part: 'right' } },
    { unit: 'hand', to: [4, 3], strike: { target: 'soldier', arm: 'right', part: 'core', hold: ['her'] } },
    { unit: 'her', to: [3, 3] },
    { unit: 'hand', to: [3, 1], strike: { target: 'machine', arm: 'right', part: 'right' } },
    { unit: 'her', to: [4, 0], strike: { target: 'machine', arm: 'right', part: 'right' } },
  ]
  it('replays from its turns to the same state, whatever the seed', () => {
    for (const seed of [1, 99]) expect(replay('last-lift', seed, lesson).state).toEqual(replay('last-lift', seed, lesson).state)
    expect({ ...replay('last-lift', 1, lesson).state, seed: 0 }).toEqual({ ...replay('last-lift', 2, lesson).state, seed: 0 })
  })
  it('hands back a report: what happened, and the arms left whole', () => {
    const who = { her: 'heroine-1' }
    expect(result(prepare('last-lift', 1), who)).toBeNull()
    expect(result(replay('last-lift', 1, lesson), who)).toEqual({ encounter: 'last-lift', won: true, fought: ['heroine-1'], barSpent: {}, moments: [{ kind: 'disarmed', by: 'heroine-1', foe: 'machine' }], found: [{ id: 'arm/shield', count: 1 }] })
  })
  it('takes a turn back, three times at most', () => {
    let f = replay('last-lift', 1, lesson.slice(0, 3))
    f = step(f, { rewind: 1 })
    expect(f.turns).toEqual(lesson.slice(0, 1))
    expect(f.state).toEqual(replay('last-lift', 1, lesson.slice(0, 1)).state)
    f = step(step(step(f, lesson[1]!), { rewind: 1 }), { rewind: 0 })
    expect(f.rewinds).toBe(3)
    expect(() => step(step(f, lesson[0]!), { rewind: 0 })).toThrow('No more turns to take back.')
  })
  it('puts the cannon on the strip after the sixth turn', () => {
    const { state } = prepare('last-lift', 1)
    expect(upcoming(state, 20).map((u) => u.id)).toEqual(['her', 'soldier', 'hand', 'her', 'soldier', 'hand', 'her', 'soldier', 'hand', 'cannon'])
  })
  it('gives a foe the same turn every time', () => {
    const s = play(prepare('last-lift', 1).state, lesson[0]!).state
    expect(s.acting).toBe('soldier')
    expect(foeTurn(s)).toEqual(foeTurn(structuredClone(s)))
  })
})
