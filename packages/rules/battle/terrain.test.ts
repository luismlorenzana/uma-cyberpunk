// Ground that changes, in a turn, and what a terminal does (docs/rpg/definition.md §4).
import { describe, expect, it } from 'vitest'
import { ARMS, begin, BLAST_WEAR, MISSIONS, theirs, BURN, DARK_REACH, FIRE_FOR, flooded, foeTurn, forecast, groundAt, heightAt, isLive, LIVE_FOR, liveTiles, painted, play, reachable, SHOCK, smashes, SMOKE_FOR, strikes, take, throws, unitOf, weaponOf, type ArmId, type Mission, type Part, type State, type SwitchSetup, type Tile, type Turn, type UnitSetup } from './index'

const HP: Record<Part, number> = { core: 30, left: 12, right: 12, legs: 14 }
const rig = (id: string, side: 'crew' | 'foe', at: Tile, more: Partial<UnitSetup> = {}): UnitSetup => ({
  id, side, at, face: side === 'crew' ? 'N' : 'S', hp: HP, arms: { left: null, right: 'rifle' }, charge: 0, move: 4, climb: 1, every: 100, first: side === 'crew' ? 0 : 50, reactions: [], ...more,
})
const armed = (right: ArmId) => ({ left: null, right })
const board = (units: UnitSetup[], more: Partial<Mission> = {}): Mission => ({
  id: 'test', heights: Array.from({ length: 7 }, () => '0000000'), blocked: [], cover: [], units, counts: [], goal: { kind: 'cancel', count: 'none' }, rewinds: 1, ...more,
})
const start = (m: Mission): State => begin(m, 1).state
const row = (z: number, from: number, to: number): Tile[] => Array.from({ length: to - from + 1 }, (_, i): Tile => [from + i, z])
const far = rig('x', 'foe', [6, 0], { first: 999 })
const hits = (s: State, turn: Turn) => take(s, turn).cues.flatMap((c) => (c.kind === 'hit' ? [[c.by, c.target, c.part, c.amount]] : []))
const go = (to: Tile, more: Partial<Turn> = {}): Turn => ({ unit: 'a', to, ...more })
const lever = (more: Partial<SwitchSetup>): SwitchSetup => ({ id: 'lever', at: [1, 6], cost: 1, does: 'live', ...more })

describe('fire', () => {
  const lit = (units: UnitSetup[] = []) => start(board([rig('a', 'crew', [0, 6]), far, ...units], { floor: { lies: { fire: row(4, 0, 6) } } }))
  it('takes the Legs of whoever ends there, and nobody who only goes through', () => {
    expect(hits(lit(), go([0, 4]))).toEqual([['ground', 'a', 'legs', BURN]])
    expect(hits(lit(), go([0, 3]))).toEqual([])
  })
  it('takes the Core once her Legs are gone', () => {
    const s = start(board([rig('a', 'crew', [0, 4], { hp: { ...HP, legs: 0 } }), far], { floor: { lies: { fire: [[0, 4]] } } }))
    expect(hits(s, go([0, 4]))).toEqual([['ground', 'a', 'core', BURN]])
  })
  it('doesn’t touch anybody above it', () => {
    const s = start(board([rig('a', 'crew', [0, 6], { hovers: true }), far], { floor: { lies: { fire: [[0, 5]] } } }))
    expect(hits(s, go([0, 5]))).toEqual([])
  })
  it('burns three rounds, then it’s gone', () => {
    let s = lit()
    while (s.time < FIRE_FOR - 100) s = play(s, go([0, 6])).state
    expect(groundAt(s, [3, 4])).toBe('fire')
    while (s.time < FIRE_FOR) s = play(s, go([0, 6])).state
    expect(groundAt(s, [3, 4])).toBeNull()
  })
  it('isn’t somewhere a foe goes to stand', () => {
    const s = start(board([rig('a', 'crew', [3, 6], { first: 500 }), rig('x', 'foe', [3, 0], { arms: armed('blade'), first: 0 })], { floor: { lies: { fire: row(4, 0, 6) } } }))
    expect(foeTurn(s).to[1]).toBe(3)
  })
})

describe('oil, barrels and blasts', () => {
  const barrel = { id: 'barrel', at: [3, 3] as Tile, hp: 8, holds: 'oil' as const }
  it('a barrel can be struck, and spills over its tile and the four beside it', () => {
    const s = start(board([rig('a', 'crew', [3, 6]), far], { cover: [barrel] }))
    expect(smashes(s, 'a').map((o) => o.to.join())).toContain('3,6')
    const { state } = take(s, go([3, 6], { smash: { prop: 'barrel', arm: 'right' } }))
    expect(Object.keys(state.ground).sort()).toEqual(['2,3', '3,2', '3,3', '3,4', '4,3'])
    expect([state.cover, groundAt(state, [3, 3])]).toEqual([[], 'oil'])
  })
  it('it takes what it stops, like any cover, and spills when that’s spent', () => {
    const s = start(board([rig('a', 'crew', [3, 6]), rig('x', 'foe', [3, 2], { first: 999 })], { cover: [{ ...barrel, hp: 4 }] }))
    expect(groundAt(take(s, go([3, 6], { strike: { target: 'x', arm: 'right', part: 'core' } })).state, [3, 2])).toBe('oil')
  })
  it('a crate holds nothing, so nobody strikes it', () => {
    const s = start(board([rig('a', 'crew', [3, 6]), far], { cover: [{ id: 'crate', at: [3, 3], hp: 8 }] }))
    expect(smashes(s, 'a')).toEqual([])
    expect(() => take(s, go([3, 6], { smash: { prop: 'crate', arm: 'right' } }))).toThrow('She can’t reach that from there.')
  })
  it('a shell lights the whole slick at once, and the forecast paints it first', () => {
    const shells = rig('a', 'crew', [3, 6], { back: 'launcher', charge: 1 })
    const s = start(board([shells, rig('x', 'foe', [6, 3], { first: 60 })], { floor: { lies: { oil: row(3, 0, 6) } } })), turn = go([3, 6], { job: { kind: 'shell', at: [3, 3] } })
    expect(painted(s, turn)).toEqual({ tiles: row(3, 0, 6).map((at) => ({ at, kind: 'fire' })), live: [], hurts: [] })
    const after = play(s, turn).state
    expect(groundAt(after, [6, 3])).toBe('fire')
    expect(hits(after, { unit: 'x', to: [6, 3] })).toEqual([['ground', 'x', 'legs', BURN]])
  })
  it('a shell on a barrel breaks it open and lights what runs out', () => {
    const s = start(board([rig('a', 'crew', [3, 6], { back: 'launcher', charge: 1 }), far], { cover: [{ ...barrel, hp: 6 }] }))
    const { state } = take(s, go([3, 6], { job: { kind: 'shell', at: [3, 3] } }))
    expect(Object.values(state.ground).map((p) => p.kind)).toEqual(Array(5).fill('fire'))
  })
  it('a charged blast lights the oil under whoever it hits, before it shoves her', () => {
    const s = start(board([rig('a', 'crew', [3, 4], { arms: armed('scattergun'), charge: 1, charged: true }), rig('x', 'foe', [3, 3], { first: 999 })], { floor: { lies: { oil: [[3, 3], [3, 2]] } } }))
    const { state } = take(s, go([3, 4], { strike: { target: 'x', arm: 'right', charged: true } }))
    expect([groundAt(state, [3, 3]), [unitOf(state, 'x').x, unitOf(state, 'x').z]]).toEqual(['fire', [3, 2]])
  })
  it('a charged blast wears down a barrel beside whoever it hits, by the scattergun’s power (definition §4)', () => {
    const s = start(board([rig('a', 'crew', [3, 5], { arms: armed('scattergun'), charge: 1, charged: true }), rig('x', 'foe', [3, 4], { first: 999 })], { cover: [{ ...barrel, at: [4, 4], hp: 20 }] }))
    const { state } = take(s, go([3, 5], { strike: { target: 'x', arm: 'right', charged: true } }))
    expect(state.cover.find((c) => c.id === 'barrel')!.hp).toBe(20 - Math.floor(ARMS.scattergun.weapon!.power * BLAST_WEAR))
  })
  it('a big attack wears a barrel it lands on down, and breaks it open when that’s spent', () => {
    const s = start(board([rig('a', 'crew', [0, 6]), rig('x', 'foe', [6, 0], { fixed: true })], { cover: [{ ...barrel, hp: 30 }], counts: [{ id: 'c', unit: 'x', part: 'right', at: 40, tiles: [[3, 3]], power: 10 }] }))
    expect(play(s, go([0, 6])).state.cover.find((c) => c.id === 'barrel')!.hp).toBe(20)
    const weak = start(board([rig('a', 'crew', [0, 6]), rig('x', 'foe', [6, 0], { fixed: true })], { cover: [barrel], counts: [{ id: 'c', unit: 'x', part: 'right', at: 40, tiles: [[3, 3]], power: 10 }] }))
    expect(groundAt(play(weak, go([0, 6])).state, [3, 3])).toBe('fire')
  })
  it('a big attack lights what it lands on', () => {
    const s = start(board([rig('a', 'crew', [0, 6]), rig('x', 'foe', [6, 0], { fixed: true })], { counts: [{ id: 'c', unit: 'x', part: 'right', at: 40, tiles: [[3, 3]] }], floor: { lies: { oil: [[3, 3], [4, 3]] } } }))
    expect(groundAt(play(s, go([0, 6])).state, [4, 3])).toBe('fire')
  })
})

describe('water and smoke', () => {
  it('water puts fire out, and a drowned fire smokes for a while', () => {
    const s = start(board([rig('a', 'crew', [0, 6]), far], { floor: { lies: { fire: [[3, 3]] } }, changes: [{ id: 'pipes', at: 50, flood: [[3, 3], [4, 3]] }] }))
    let after = play(s, go([0, 6])).state
    expect([groundAt(after, [3, 3]), groundAt(after, [4, 3]), flooded(after)]).toEqual(['smoke', 'water', [[4, 3]]])
    while (after.time < 50 + SMOKE_FOR) after = play(after, go([0, 6])).state
    expect(groundAt(after, [3, 3])).toBeNull()
  })
  it('a shot through smoke does half, and so does one at somebody in it', () => {
    const smoky = (tiles: Tile[], more: Partial<Mission> = {}) => start(board([rig('a', 'crew', [3, 6]), rig('x', 'foe', [3, 2], { first: 999 })], { floor: { lies: { smoke: tiles } }, ...more }))
    const shot = go([3, 6], { strike: { target: 'x', arm: 'right', part: 'core' } })
    expect(([[3, 4], [3, 2], [5, 4], [3, 6]] as Tile[]).map((t) => hits(smoky([t]), shot)[0]![3])).toEqual([5, 5, 10, 10])
    expect(forecast(smoky([[3, 4]]), shot as never).behind).toBe('smoke')
    // One thing in the way is as good as two.
    expect(hits(smoky([[3, 4]], { cover: [{ id: 'crate', at: [3, 3], hp: 10 }] }), shot)[0]![3]).toBe(5)
  })
  it('doesn’t hide anybody from close work', () => {
    const s = start(board([rig('a', 'crew', [3, 3], { arms: armed('blade') }), rig('x', 'foe', [3, 2], { first: 999 })], { floor: { lies: { smoke: [[3, 2]] } } }))
    expect(hits(s, go([3, 3], { strike: { target: 'x', arm: 'right', part: 'core' } }))[0]![3]).toBe(14)
  })
})

describe('live ground', () => {
  const cable = lever({ at: [1, 6] }), wet = { floor: { lies: { water: row(5, 0, 4) } }, switches: [cable] }
  const thrower = (more: Partial<UnitSetup> = {}) => rig('a', 'crew', [0, 6], { charge: 1, ...more })
  it('a cable shocks everyone in the water it touches, then whoever steps in it, for a round', () => {
    const s = start(board([thrower(), rig('x', 'foe', [4, 5], { first: 50, move: 0 }), rig('y', 'foe', [6, 5], { first: 60, arms: armed('blade') })], wet))
    const { state, cues } = take(s, go([0, 6], { use: 'lever' }))
    expect(cues.flatMap((c) => (c.kind === 'hit' ? [[c.target, c.amount]] : []))).toEqual([['x', SHOCK]])
    expect([...liveTiles(state)].sort()).toEqual(['0,5', '1,5', '1,6', '2,5', '3,5', '4,5'])
    const next = play(s, go([0, 6], { use: 'lever' })).state
    expect([next.acting, hits(next, { unit: 'x', to: [4, 5] })]).toEqual(['x', [['ground', 'x', 'core', SHOCK]]])
    const later = { ...next, time: LIVE_FOR + 10 }
    expect(isLive(later, [2, 5])).toBe(false)
  })
  it('whoever walks through it is shocked once, however far she goes', () => {
    const s = { ...start(board([rig('a', 'crew', [2, 6]), far], { floor: { cables: [[0, 5]], lies: { water: [...row(5, 0, 4), ...row(4, 0, 4)] } } })) }
    expect(hits(s, go([2, 4]))).toEqual([['ground', 'a', 'core', SHOCK]])
    expect(hits(s, go([2, 3]))).toEqual([['ground', 'a', 'core', SHOCK]])
  })
  it('runs through grating as it does through water, and not through anything else', () => {
    const s = start(board([thrower(), far], { floor: { grating: row(5, 0, 2), lies: { water: [[3, 5], [5, 5]] } }, switches: [cable] }))
    expect([...liveTiles(take(s, go([0, 6], { use: 'lever' })).state)].sort()).toEqual(['0,5', '1,5', '1,6', '2,5', '3,5'])
  })
  it('lights any oil it reaches', () => {
    const s = start(board([thrower(), far], { floor: { lies: { water: row(5, 0, 2), oil: row(4, 2, 5) } }, switches: [cable] }))
    expect(painted(s, go([0, 6], { use: 'lever' })).tiles).toEqual(row(4, 2, 5).map((at) => ({ at, kind: 'fire' })))
  })
  it('shocks whoever’s standing where the water runs to', () => {
    const s = start(board([rig('a', 'crew', [3, 6]), rig('x', 'foe', [3, 2], { first: 999 })], { cover: [{ id: 'pipe', at: [3, 3], hp: 4, holds: 'water' }], floor: { cables: [[2, 3]] } }))
    expect(hits(s, go([3, 6], { smash: { prop: 'pipe', arm: 'right' } }))).toEqual([['ground', 'x', 'core', SHOCK]])
  })
  it('a cable with nothing to run through isn’t worth throwing', () => {
    expect(throws(start(board([thrower(), far], { switches: [cable] })), 'a')).toEqual([])
  })
})

describe('terminals', () => {
  const at = (s: State, id: string) => [unitOf(s, id).x, unitOf(s, id).z]
  const press = go([0, 6], { use: 'lever' }), a = rig('a', 'crew', [0, 6], { charge: 1 })
  it('a door is a wall until it’s opened, for walking and for shoving', () => {
    const s = start(board([a, far], { switches: [lever({ does: 'door', tiles: row(4, 0, 6) })] }))
    expect(reachable(s, 'a').every((p) => p.to[1] > 4)).toBe(true)
    const open = play(s, press).state
    expect(reachable(open, 'a').some((p) => p.to[1] < 4)).toBe(true)
  })
  it('a lift takes its tiles to another level, with whoever’s on them', () => {
    const s = start(board([a, rig('b', 'crew', [3, 3], { first: 10 }), far], { switches: [lever({ does: 'lift', tiles: [[3, 3], [4, 3]], to: 2 })] })), { state } = take(s, press)
    expect([heightAt(state.mission, [3, 3]), heightAt(state.mission, [3, 2]), at(state, 'b')]).toEqual([2, 0, [3, 3]])
    expect(heightAt(s.mission, [3, 3])).toBe(0)
  })
  it('with the lights out, no gun reaches past two tiles, theirs or yours, for a round', () => {
    const s = start(board([a, rig('x', 'foe', [0, 3], { first: 50 })], { switches: [lever({ does: 'dark' })] })), dark = play(s, press).state
    expect(ARMS.rifle.weapon!.range[1]).toBeGreaterThan(DARK_REACH)
    expect([weaponOf(dark, 'x', 'right')!.range[1], strikes(dark, 'x').every((o) => Math.abs(o.to[0]) + Math.abs(o.to[1] - 6) <= DARK_REACH)]).toEqual([DARK_REACH, true])
    expect(weaponOf({ ...dark, time: 200 }, 'x', 'right')!.range[1]).toBe(4)
  })
  it('an airlock drags everyone in its line two tiles toward it, and nobody who’s anchored', () => {
    const line = row(2, 0, 6), s = start(board([a, rig('b', 'crew', [3, 2], { first: 10 }), rig('x', 'foe', [4, 2]), rig('y', 'foe', [6, 2], { steady: true }), rig('z', 'foe', [5, 3])], { switches: [lever({ does: 'airlock', tiles: line })] }))
    const { state, cues } = take(s, press)
    expect(['b', 'x', 'y', 'z'].map((id) => at(state, id))).toEqual([[1, 2], [2, 2], [6, 2], [5, 3]])
    expect(cues.filter((c) => c.kind === 'push')).toHaveLength(2)
  })
  it('leaves a hover where she is: vacuum is ground, and she feels none of it', () => {
    const s = start(board([a, rig('x', 'foe', [4, 2], { hovers: true })], { switches: [lever({ does: 'airlock', tiles: row(2, 0, 6) })] }))
    expect(at(take(s, press).state, 'x')).toEqual([4, 2])
  })
  it('stops them at whoever’s in the way', () => {
    const s = start(board([a, rig('x', 'foe', [0, 2], { steady: true }), rig('y', 'foe', [2, 2])], { switches: [lever({ does: 'airlock', tiles: row(2, 0, 6) })] }))
    expect(at(take(s, press).state, 'y')).toEqual([1, 2])
  })
  it('works once, and takes a Charge and the turn', () => {
    const s = play(start(board([a, far], { switches: [lever({ does: 'dark' })] })), press).state
    expect(() => take(s, press)).toThrow('She can’t throw that from there.')
    expect(throws(s, 'a')).toEqual([])
  })
  it('a foe throws one that’s theirs as well, when it hurts you more than it hurts them', () => {
    const wired = (anyone?: true) => start(board([rig('a', 'crew', [3, 5], { first: 500 }), rig('x', 'foe', [0, 6], { first: 0, charge: 1, move: 0, arms: armed('blade') })], { floor: { lies: { water: row(5, 0, 4) } }, switches: [lever({ ...(anyone && { anyone }) })] }))
    expect([foeTurn(wired(true)).use, foeTurn(wired()).use]).toEqual(['lever', undefined])
  })
  it('from the second act on, a terminal on their half of the board is theirs, and the foe throws it when it hurts you more', () => {
    const laid = (mark: 1 | 2, ours?: true) => start(theirs(board([rig('a', 'crew', [3, 5], { first: 500 }), rig('x', 'foe', [0, 6], { first: 0, charge: 1, move: 0, arms: armed('blade') })], { mark, floor: { lies: { water: row(5, 0, 4) } }, switches: [lever({ ...(ours && { ours }) })] })))
    expect([foeTurn(laid(2)).use, foeTurn(laid(1)).use, foeTurn(laid(2, true)).use]).toEqual(['lever', undefined, undefined])
  })
})

describe('somebody in a Collar', () => {
  it('stays on her route, whoever shoves her', () => {
    const route: Tile[] = [[3, 3], [4, 3], [5, 3]], held = rig('x', 'foe', [3, 3], { face: 'E', collar: { march: 1, route }, first: 999 })
    const s = start(board([rig('a', 'crew', [3, 4], { arms: armed('maul'), charge: 1, charged: true }), held]))
    const { state } = take(s, go([3, 4], { strike: { target: 'x', arm: 'right', part: 'legs', charged: true } }))
    expect([unitOf(state, 'x').x, unitOf(state, 'x').z]).toEqual([3, 3])
  })
})

describe('cover by the Mark (definition §4)', () => {
  it('takes 10 at the first Mark, then 12, 15 and 18; a barrel keeps its own', () => {
    const plain = { id: 'crate', at: [3, 3] as Tile }, oil = { id: 'barrel', at: [4, 3] as Tile, hp: 8, holds: 'oil' as const }
    for (const [mark, hp] of [[1, 10], [2, 12], [3, 15], [4, 18]] as const) {
      const s = start(board([rig('a', 'crew', [0, 6]), far], { mark, cover: [plain, oil] }))
      expect(s.cover.map((c) => c.hp)).toEqual([hp, 8])
    }
  })
  it('is never a hover’s: shots at her pass any cover by', () => {
    const shoot = (hovers: boolean) => { const s = start(board([rig('a', 'crew', [3, 6]), rig('x', 'foe', [3, 2], { ...(hovers && { hovers: true as const }), first: 999 })], { cover: [{ id: 'crate', at: [3, 3] }] })); return hits(s, go([3, 6], { strike: { target: 'x', arm: 'right' } })) }
    expect(shoot(true)[0]![3]).toBeGreaterThan(shoot(false)[0]![3] as number)
  })
})

describe('on paper (definition §4, "Where you stand is what you hit")', () => {
  it('a guard’s Core has 18', () => {
    // A guard in her full rig: the shield and the gun. A light one carries less, and her Core is less too.
    const guards = ['dry-lock', 'shift-change'].flatMap((id) => MISSIONS[id]!.units.filter((u) => u.side === 'foe' && !u.fixed && !u.tier && u.arms.left === 'shield'))
    expect(guards.length).toBeGreaterThan(0)
    for (const g of guards) expect([g.id, g.hp.core]).toEqual([g.id, 18])
  })
})
