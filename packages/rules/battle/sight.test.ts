// Out of sight (docs/foes.md, `unseen` and "The ten Queens"): somebody unseen can't be reached from beyond the next tile by any blow there
// is until she strikes, and a Queen's Core, up on her rig, only from beside her, all fight. One rule, `inSight`, that every way goes
// through: a weapon, a join, a hack, a drop-in, a signature of any shape, a shell and a watch.
import { describe, expect, it } from 'vitest'
import { at, begin, canJob, canSign, decoyAt, distance, dropTo, MISSIONS, onTerms, play, prepare, QUEENS, setupOf, SYSTEMS, take, targetable, unitOf, weaponOf, type Crew, type Mission, type Part, type State, type Tile, type Turn, type UnitSetup } from './index'

const HP: Record<Part, number> = { core: 30, left: 12, right: 12, legs: 14 }
const rig = (id: string, side: 'crew' | 'foe', where: Tile, more: Partial<UnitSetup> = {}): UnitSetup => ({
  id, side, at: where, face: side === 'crew' ? 'N' : 'S', hp: HP, arms: { left: null, right: 'rifle' }, charge: 0, move: 4, climb: 1, every: 100, first: side === 'crew' ? 0 : 50, reactions: [], ...more,
})
const board = (units: UnitSetup[]): Mission => ({ id: 'test', heights: Array.from({ length: 7 }, () => '0000000'), blocked: [], cover: [], units, counts: [], goal: { kind: 'cancel', count: 'none' }, rewinds: 1 })
const hitOn = (s: State, turn: Turn, whom: string) => take(s, turn).cues.filter((c) => c.kind === 'hit' && c.target === whom)
const acting = (s: State, id: string): State => ({ ...s, acting: id })

describe('somebody unseen', () => {
  // She's four tiles up the board from the three of them; the blade's beside her.
  const unseen = rig('x', 'foe', [3, 1], { way: 'unseen', first: 999, arms: { left: null, right: 'blade' } })
  const start = (...crew: UnitSetup[]) => begin(board([...crew, unseen]), 1).state

  it('can’t be aimed at, signed at or shelled from beyond the next tile', () => {
    const s = start(rig('a', 'crew', [3, 5], { signature: { shape: 'line', twist: 'later' }, charge: 3 }), rig('c', 'crew', [2, 5], { back: 'launcher', charge: 1 }))
    const x = unitOf(s, 'x')
    expect(x.hidden).toBe(true)
    expect(targetable(s, x, [3, 5], weaponOf(s, 'a', 'right')!)).toEqual([])
    expect(targetable(s, x, [3, 2], weaponOf(s, 'a', 'right')!).length).toBeGreaterThan(0)
    expect(canSign(s, 'a', [3, 5], { kind: 'line', dir: 'N' })).toBe(false)
    expect(canJob(s, 'c', [2, 5], { kind: 'shell', at: [3, 1] })).toBe(true)
    expect(hitOn(acting(s, 'c'), { unit: 'c', to: [2, 5], job: { kind: 'shell', at: [3, 1] } }, 'x')).toEqual([])
  })

  it('stays unseen when somebody else hits her, and is seen once she strikes, until a turn of hers without one', () => {
    const s = start(rig('b', 'crew', [3, 2], { arms: { left: null, right: 'blade' } }), rig('a', 'crew', [3, 5]))
    const after = take(s, { unit: 'b', to: [3, 2], strike: { target: 'x', arm: 'right', part: 'core' } }).state
    expect(unitOf(after, 'x').hidden).toBe(true)
    // Her own strike finds her: from anywhere, now.
    const struck = take(acting(after, 'x'), { unit: 'x', to: [3, 1], strike: { target: 'b', arm: 'right' } }).state
    expect(unitOf(struck, 'x').hidden).toBe(false)
    expect(targetable(struck, unitOf(struck, 'x'), [3, 5], weaponOf(struck, 'a', 'right')!).length).toBeGreaterThan(0)
    // A turn of hers without a strike, and she's gone again.
    const waited = take(acting(struck, 'x'), { unit: 'x', to: [4, 0] }).state
    expect(unitOf(waited, 'x').hidden).toBe(true)
  })

  it('can’t be dropped on from further off', () => {
    const s = start(rig('a', 'crew', [3, 4], { charge: 3, skills: ['drop-in'] } as Partial<UnitSetup>))
    expect(dropTo(s, 'a', 'x')).toBeNull()
  })
})

const crew = (level: number, rank: 1 | 2 | 3): Crew => Object.fromEntries(['her', 'blade', 'gun', 'net', 'med'].map((id) => [id, { level, ranks: { bulwark: rank, thruster: rank, launcher: rank, deck: rank, med: rank } }]))
const FOURTH = crew(16, 3)
describe('a Queen’s Core, only from beside her', () => {
  const Q = 'queen-arclight-outer'
  /** Her left arm broken, the blade up on its tile beside her, and the gun three tiles off below. */
  function climbed(): State {
    const s = prepare(Q, 7, {}, undefined, FOURTH).state, left = unitOf(s, 'left'), blade = unitOf(s, 'blade'), gun = unitOf(s, 'gun')
    left.kneels = true
    ;[blade.x, blade.z] = [4, 2]
    ;[gun.x, gun.z] = [5, 5]
    return s
  }

  it('is out of sight from further off even after she’s been hit, and only from beside her can it be struck', () => {
    const s = climbed(), queen = unitOf(s, 'queen')
    expect(targetable(s, queen, [4, 2], weaponOf(s, 'blade', 'right')!)).toContain('core')
    const after = take(acting(s, 'blade'), { unit: 'blade', to: [4, 2], strike: { target: 'queen', arm: 'right' } }).state
    expect(unitOf(after, 'queen').hp.core).toBeLessThan(queen.hp.core)
    expect(unitOf(after, 'queen').hidden).toBe(true)
    for (const arm of ['left', 'right'] as const) {
      const w = weaponOf(after, 'gun', arm)
      if (w) expect(targetable(after, unitOf(after, 'queen'), [5, 5], w)).toEqual([])
    }
    expect(distance([5, 5], at(unitOf(after, 'queen')))).toBe(3)
    expect(() => take(acting(after, 'gun'), { unit: 'gun', to: [5, 5], strike: { target: 'queen', arm: 'right' } })).toThrow()
  })

  it('sings twice across the two rows you have to cross, a third time on Hard, and breaking her right arm stops it', () => {
    const m = MISSIONS[Q]!
    expect(m.counts.map((c) => [c.id, c.unit])).toEqual([['song', 'right'], ['song-2', 'right']])
    for (const c of m.counts) expect([...new Set(c.tiles.map((t) => t[1]))].sort()).toEqual([5, 6])
    expect(onTerms(m, { difficulty: 'hard' }).counts.map((c) => c.id)).toEqual(['song', 'song-2', 'song-3'])
    const s = climbed(), right = unitOf(s, 'right'), blade = unitOf(s, 'blade')
    right.hp.core = 1
    ;[blade.x, blade.z] = [6, 3]
    const { state, cues } = take(acting(s, 'blade'), { unit: 'blade', to: [6, 3], strike: { target: 'right', arm: 'right' } })
    expect(cues.filter((c) => c.kind === 'cancel').map((c) => c.kind === 'cancel' && c.count).sort()).toEqual(['song', 'song-2'])
    expect(state.counts).toEqual([])
  })

  it('has her Chorus on the gantry behind her, and two more by round three', () => {
    for (const m of QUEENS) {
      const late = m.units.filter((u) => u.arrives)
      expect(late, m.id).toHaveLength(2)
      for (const u of late) expect(u.first, m.id).toBeLessThanOrEqual(300)
      for (const u of m.units.filter((k) => k.side === 'foe' && !k.limb && !k.aloft && !k.arrives)) expect(u.at[1], `${m.id} ${u.id}`).toBeLessThanOrEqual(1)
    }
  })

  it('never lets a decoy move a piece of her rig', () => {
    const s = prepare('queen-nacre-inner', 7, {}, undefined, FOURTH).state
    expect(setupOf(s.mission, 'queen').way).toBe('decoy')
    for (const id of ['queen', 'left', 'right', 'legs']) expect(decoyAt(s, unitOf(s, id), [5, 8]), id).toBeNull()
  })

  it('is 11 × 9 at the fourth Mark, with the same three rig tiles at her node, in the Concord and in the Hush', () => {
    const rigRows = (m: Mission) => m.heights.slice(2, 5)
    const first = rigRows(QUEENS[0]!)
    for (const m of [...QUEENS, ...SYSTEMS.map((s) => MISSIONS[`hush-${s}`]!)]) {
      expect([m.heights.length, ...new Set(m.heights.map((r) => r.length))], m.id).toEqual([9, 11])
      expect(m.mark, m.id).toBe(4)
      expect(rigRows(m), m.id).toEqual(first)
      expect(['queen', 'left', 'right', 'legs'].map((id) => m.units.find((u) => u.id === id)!.at), m.id).toEqual([[5, 2], [4, 2], [6, 2], [5, 3]])
    }
  })
})
