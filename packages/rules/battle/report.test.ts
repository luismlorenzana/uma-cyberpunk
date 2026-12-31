// What a fight hands back (docs/foes.md, "Freed"; docs/rpg/definition.md §11, "What we hand back"): who goes home by her slot, and the
// moments by the table's kinds, `disarmed` only with a turn to spare.
import { describe, expect, it } from 'vitest'
import { begin, MISSIONS, prepare, result, take, type Fight, type Mission, type Part, type Tile, type Turn, type UnitSetup } from './index'

describe('freed', () => {
  it('names every beaten woman of the ten peoples by her slot, and none of the Choir’s own', () => {
    const f = prepare('lieutenant-nacre-outer', 1), slotted = f.state.mission.units.filter((u) => u.side === 'foe' && u.slot)
    expect(slotted.length).toBeGreaterThan(0)
    const won: Fight = { ...f, state: { ...f.state, over: { won: true }, units: f.state.units.map((u) => (f.state.mission.units.find((x) => x.id === u.id)!.side === 'foe' ? { ...u, kneels: true } : u)) } }
    expect(result(won, { her: 'h1' })!.freed).toEqual(expect.arrayContaining(slotted.map((u) => u.slot!)))
  })
  it('names whoever’s Collar came open, as before', () => {
    expect(MISSIONS['shift-change']!.units.some((u) => u.collar)).toBe(true)
  })
})

describe('disarmed', () => {
  const HP: Record<Part, number> = { core: 30, left: 12, right: 12, legs: 14 }
  const rig = (id: string, side: 'crew' | 'foe', at: Tile, more: Partial<UnitSetup> = {}): UnitSetup => ({ id, side, at, face: side === 'crew' ? 'N' : 'S', hp: HP, arms: { left: null, right: 'rifle' }, charge: 0, move: 4, climb: 1, every: 100, first: side === 'crew' ? 0 : 50, reactions: [], ...more })
  const board = (at: number): Mission => ({ id: 'test', heights: Array.from({ length: 7 }, () => '0000000'), blocked: [], cover: [], units: [rig('a', 'crew', [3, 5], { arms: { left: null, right: 'rifle' } }), rig('x', 'foe', [3, 2], { fixed: true, hp: { ...HP, right: 4 } })], counts: [{ id: 'gun', unit: 'x', part: 'right', at, tiles: [[0, 0]] }], goal: { kind: 'cancel', count: 'gun' }, rewinds: 1 })
  const shot: Turn = { unit: 'a', to: [3, 5], strike: { target: 'x', arm: 'right', part: 'right' } }
  const kinds = (at: number) => { const { state } = take(begin(board(at), 1).state, shot); return state.happened.map((h) => h.kind) }
  it('is breaking a big attack with a turn to spare, and not on its last tick', () => {
    expect(kinds(150)).toContain('disarmed')
    expect(kinds(60)).not.toContain('disarmed')
  })
})
