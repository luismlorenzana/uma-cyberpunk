import { describe, expect, it } from 'vitest'
import { begin, foeTurn, forecast, play, prepare, reachable, replay, result, RpgError, step, take, unitOf, upcoming, type ArmId, type Mission, type Part, type State, type Tile, type Turn, type UnitSetup } from './index'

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
