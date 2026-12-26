// Signatures (docs/rpg/definition.md §9): five moves by hand, and every pair of a shape and a twist by machine, because 200
// Heroines will be dealt from them.
import { describe, expect, it } from 'vitest'
import { begin, canSign, flooded, forecast, groundAt, play, prepare, shielded, SHAPES, signHelps, signs, take, turnsOf, TWISTS, unitOf, type Aim, type Mission, type Part, type Shape, type Signature, type State, type Tile, type Twist, type UnitSetup } from './index'

const HP: Record<Part, number> = { core: 30, left: 12, right: 12, legs: 14 }
const rig = (id: string, side: 'crew' | 'foe', at: Tile, more: Partial<UnitSetup> = {}): UnitSetup => ({ id, side, at, face: side === 'crew' ? 'N' : 'S', hp: HP, arms: { left: null, right: 'rifle' }, charge: 1, move: 4, climb: 1, every: 100, first: side === 'crew' ? 0 : 50, reactions: [], ...more })
const board = (units: UnitSetup[], more: Partial<Mission> = {}): State => begin({ id: 'test', heights: Array.from({ length: 7 }, () => '0000000'), blocked: [], cover: [], units, counts: [], goal: { kind: 'cancel', count: 'none' }, rewinds: 1, ...more }, 1).state
const her = (shape: Shape, twist: Twist, at: Tile = [3, 6], more: Partial<UnitSetup> = {}) => rig('a', 'crew', at, { charge: 2, signature: { shape, twist }, ...more })
const does = (s: State, aim: Aim) => { const u = unitOf(s, 'a'); return take(s, { unit: 'a', to: [u.x, u.z], sign: aim }) }

describe('the five', () => {
  it('Last call: a shot through a row, and they all act later', () => {
    const s = board([her('line', 'later'), rig('x', 'foe', [3, 4]), rig('y', 'foe', [3, 2], { first: 60 }), rig('z', 'foe', [4, 3], { first: 70 })]), { state } = does(s, { kind: 'line', dir: 'N' })
    expect([unitOf(state, 'x').hp.core, unitOf(state, 'y').hp.core, unitOf(state, 'z').hp.core]).toEqual([12, 12, 30])
    expect([unitOf(state, 'x').next, unitOf(state, 'y').next, unitOf(state, 'z').next]).toEqual([100, 110, 70])
    expect(unitOf(state, 'a').charge).toBe(0)
    expect(canSign(s, 'a', [3, 6], { kind: 'line', dir: 'W' })).toBe(false)
  })
  it('Falling star: over everything onto somebody, and harder on an arm', () => {
    const s = board([her('leap', 'arms', [3, 5]), rig('w', 'foe', [3, 4], { first: 60 }), rig('x', 'foe', [3, 2], { face: 'E' })], { blocked: [[2, 4], [4, 4]] })
    const { state } = does(s, { kind: 'leap', at: [3, 1], unit: 'x', part: 'left' })
    expect([unitOf(state, 'a').x, unitOf(state, 'a').z, unitOf(state, 'x').hp.left]).toEqual([3, 1, 0])
    expect(canSign(s, 'a', [3, 5], { kind: 'leap', at: [3, 4], unit: 'x' })).toBe(false)
  })
  it('Behind me: changes places, and leaves a wall between them and the nearest foe', () => {
    const s = board([her('swap', 'shelter'), rig('b', 'crew', [3, 3], { first: 80 }), rig('x', 'foe', [3, 0])]), { state } = does(s, { kind: 'swap', unit: 'b' })
    expect([unitOf(state, 'a').z, unitOf(state, 'b').z]).toEqual([3, 6])
    expect(state.cover.map((c) => c.at)).toEqual([[3, 2], [3, 5]])
  })
  it('Got your number: hits on her do half as much again for a round, and her Charge is gone', () => {
    const s = board([her('mark', 'spill'), rig('b', 'crew', [3, 5], { first: 40 }), rig('x', 'foe', [3, 2], { charge: 3 })]), { state } = does(s, { kind: 'mark', unit: 'x' })
    expect(unitOf(state, 'x').charge).toBe(0)
    const next = play(s, { unit: 'a', to: [3, 6], sign: { kind: 'mark', unit: 'x' } }).state, hit = (t: State) => forecast(t, { unit: 'b', to: [3, 5], strike: { target: 'x', arm: 'right', part: 'core' } }).by[0]!.amount
    expect(next.acting).toBe('b')
    expect(hit(next)).toBe(15)
    expect(hit({ ...next, time: 200 })).toBe(10)
  })
  it('Breathing room: everyone of hers in nine tiles gets some of everything back', () => {
    const s = board([her('field', 'mend'), rig('b', 'crew', [3, 5], { first: 80 }), rig('c', 'crew', [6, 0], { first: 81 }), rig('x', 'foe', [2, 5])])
    for (const id of ['b', 'c', 'x']) Object.assign(unitOf(s, id), { hp: { core: 10, left: 0, right: 5, legs: 14 } })
    const { state } = does(s, { kind: 'field', at: [3, 5] })
    expect(unitOf(state, 'b').hp).toEqual({ core: 20, left: 10, right: 12, legs: 14 })
    for (const id of ['c', 'x']) expect(unitOf(state, id).hp.core).toBe(10)
  })
  it('knows when it’d be three Charge for nothing', () => {
    const helps = (s: State, aim: Aim) => signHelps(s, 'a', [unitOf(s, 'a').x, unitOf(s, 'a').z], aim)
    const mending = board([her('field', 'mend'), rig('b', 'crew', [3, 5], { first: 80 }), rig('x', 'foe', [0, 0])])
    expect(helps(mending, { kind: 'field', at: [3, 5] })).toBe(false)
    unitOf(mending, 'b').hp.legs = 3
    expect(helps(mending, { kind: 'field', at: [3, 5] })).toBe(true)
    // Nowhere for a wall to go, because there's somebody standing there: that's a rescue. With nobody near, it's only a walk.
    const pressed = board([her('swap', 'shelter', [1, 6]), rig('b', 'crew', [3, 3], { first: 80 }), rig('x', 'foe', [3, 2])], { blocked: [[1, 5]] })
    expect(does(pressed, { kind: 'swap', unit: 'b' }).cues.some((c) => c.kind === 'walled')).toBe(false)
    expect(helps(pressed, { kind: 'swap', unit: 'b' })).toBe(true)
    const quiet = board([her('swap', 'spill', [3, 6]), rig('b', 'crew', [3, 5], { first: 80 }), rig('x', 'foe', [3, 0])])
    expect(helps(quiet, { kind: 'swap', unit: 'b' })).toBe(false)
  })
  it('costs three, so it can’t be the first thing she does, and it’s her turn', () => {
    const s = board([her('mark', 'spill', [3, 6], { charge: 1 }), rig('x', 'foe', [3, 3])])
    expect(signs(s, 'a')).toEqual([])
    expect(() => does(s, { kind: 'mark', unit: 'x' })).toThrow('She can’t do that')
    expect(prepare('dry-lock', 1).state.units.filter((u) => u.charge >= 3)).toEqual([])
  })
})

describe('the other five shapes', () => {
  const spot = (s: State, id: string) => [unitOf(s, id).x, unitOf(s, id).z]
  it('a cone takes everybody in the eight tiles in front of her', () => {
    const s = board([her('cone', 'later'), rig('x', 'foe', [2, 5]), rig('y', 'foe', [5, 4], { first: 60 }), rig('z', 'foe', [3, 3], { first: 70 })]), { state } = does(s, { kind: 'cone', dir: 'N' })
    expect(['x', 'y', 'z'].map((id) => Object.values(unitOf(state, id).hp).some((n, i) => n < Object.values(HP)[i]!))).toEqual([true, true, false])
  })
  it('a ring takes everybody round her, corners too, and nobody of yours', () => {
    const s = board([her('ring', 'sooner', [3, 3]), rig('b', 'crew', [3, 4], { first: 80 }), rig('x', 'foe', [2, 2]), rig('y', 'foe', [4, 3], { first: 60 }), rig('z', 'foe', [3, 1], { first: 70 })]), { state } = does(s, { kind: 'ring' })
    expect([unitOf(state, 'x').hp.legs, unitOf(state, 'z').hp.core, unitOf(state, 'b').hp.core].slice(1)).toEqual([30, 30])
    expect(['x', 'y'].every((id) => Object.values(unitOf(state, id).hp).reduce((a, b) => a + b, 0) < 68)).toBe(true)
    expect(unitOf(state, 'a').next).toBe(50)
  })
  it('a throw puts whoever’s beside her on any free tile within three, and a drop makes it worse', () => {
    const heights = [...Array(6).fill('1111111'), '1000000'], s = board([her('throw', 'later', [1, 5]), rig('x', 'foe', [2, 5]), rig('y', 'foe', [6, 0], { first: 60 })], { heights })
    const { state } = does(s, { kind: 'throw', unit: 'x', at: [3, 6] })
    expect([spot(state, 'x'), unitOf(state, 'x').hp.legs, unitOf(state, 'x').hp.core]).toEqual([[3, 6], 0, 30])
    expect(unitOf(does(s, { kind: 'throw', unit: 'x', at: [3, 4] }).state, 'x').hp.legs).toBe(0)
    expect(canSign(s, 'a', [1, 5], { kind: 'throw', unit: 'x', at: [6, 5] })).toBe(false)
    expect(canSign(s, 'a', [1, 5], { kind: 'throw', unit: 'y', at: [3, 4] })).toBe(false)
  })
  it('a pull brings her in from five tiles off, with her back to you', () => {
    const s = board([her('pull', 'spill', [3, 6]), rig('x', 'foe', [3, 2], { charge: 2 }), rig('y', 'foe', [0, 0], { first: 60 })]), { state } = does(s, { kind: 'pull', unit: 'x' })
    expect([spot(state, 'x'), unitOf(state, 'x').face, unitOf(state, 'x').charge]).toEqual([[3, 5], 'N', 0])
    const between = board([her('pull', 'spill', [3, 6]), rig('x', 'foe', [3, 2]), rig('y', 'foe', [3, 4], { first: 60 })])
    expect(canSign(between, 'a', [3, 6], { kind: 'pull', unit: 'x' })).toBe(false)
  })
  it('a push sends her three tiles, and nobody anchored goes anywhere', () => {
    const s = (more: Partial<UnitSetup> = {}) => board([her('push', 'later', [3, 5]), rig('x', 'foe', [3, 4], more)])
    const { state } = does(s(), { kind: 'push', unit: 'x' })
    expect([spot(state, 'x'), unitOf(state, 'x').hp.core]).toEqual([[3, 1], 18])
    expect(signs(s({ steady: true }), 'a')).toEqual([])
  })
})

describe('the other five twists', () => {
  const mark = (twist: Twist, more: Partial<UnitSetup> = {}, rest: Partial<Mission> = {}) => { const s = board([her('mark', twist), rig('x', 'foe', [3, 3], more), rig('y', 'foe', [0, 0], { first: 60 })], rest); return does(s, { kind: 'mark', unit: 'x' }).state }
  it('bare: no shield or cover is any use to her for a round', () => {
    const s = mark('bare', { arms: { left: 'shield', right: null } })
    expect([shielded(s, unitOf(s, 'x'), 'front'), shielded({ ...s, time: 100 }, unitOf(s, 'x'), 'front')]).toEqual([false, true])
  })
  it('burn: the floor under her is on fire', () => { expect(groundAt(mark('burn'), [3, 3])).toBe('fire') })
  it('soak: it runs out all round her, and she can’t move for a turn', () => { const s = mark('soak'); expect([flooded(s).length, unitOf(s, 'x').pinned]).toEqual([5, true]) })
  it('legs: nine, where the shape doesn’t hit them itself', () => { expect(unitOf(mark('legs'), 'x').hp.legs).toBe(5) })
  it('sooner: her own turn comes back half a round early', () => { expect(unitOf(mark('sooner'), 'a').next).toBe(50) })
})

describe('any shape with any twist', () => {
  const pairs = SHAPES.flatMap((shape) => TWISTS.map((twist): Signature => ({ shape, twist })))
  /** A crowd round her, everybody a little hurt and the foes holding Charge, so every twist has something to do. */
  const crowd = ({ shape, twist }: Signature) => {
    const s = board([her(shape, twist, [3, 4]), rig('b', 'crew', [2, 4], { first: 80 }), rig('c', 'crew', [3, 5], { first: 81 }), rig('x', 'foe', [3, 2], { charge: 2 }), rig('y', 'foe', [4, 4], { charge: 2, first: 60 })])
    for (const u of s.units) if (['a', 'b', 'c'].includes(u.id)) u.hp = { core: 20, left: 6, right: 6, legs: 8 }
    return s
  }
  it.each(pairs)('$shape, then $twist: can be used, does its twist, and costs three', (pair) => {
    const s = crowd(pair), aims = signs(s, 'a')
    expect(aims.length).toBeGreaterThan(0)
    const cues = aims.flatMap((aim) => { const { state, cues: said } = does(s, aim); expect(unitOf(state, 'a').charge).toBe(0); return said })
    // On an arm, on the Legs, or a word of its own.
    const shows = { later: 'later', sooner: 'sooner', bare: 'bared', burn: 'ground', soak: 'pinned', shelter: 'walled', spill: 'charge', mend: 'mend' } as const
    if (pair.twist === 'arms' || pair.twist === 'legs') expect(cues.some((c) => c.kind === 'hit' && c.by === 'sign' && (pair.twist === 'legs' ? c.part === 'legs' : c.part === 'left' || c.part === 'right'))).toBe(true)
    else expect(cues.map((c) => c.kind)).toContain(shows[pair.twist])
  })
  it('leaves nobody on the same tile or off the board, and never touches the state it was given', () => {
    for (const pair of pairs) {
      const s = crowd(pair), before = JSON.stringify(s)
      for (const aim of signs(s, 'a')) { const { state } = does(s, aim), on = state.units.filter((u) => u.here).map((u) => `${u.x},${u.z}`); expect(new Set(on).size, JSON.stringify(aim)).toBe(on.length); for (const u of state.units) expect(u.x >= 0 && u.z >= 0 && u.x < 7 && u.z < 7).toBe(true) }
      expect(JSON.stringify(s)).toBe(before)
    }
  })
  it('is something the look-ahead knows about', () => { expect(turnsOf(crowd({ shape: 'line', twist: 'later' })).some((t) => t.sign)).toBe(true) })
})
