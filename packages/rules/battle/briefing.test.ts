// The briefing and the Hangar in the save (docs/rpg/definition.md §3, "Every action saves"): the seats, the landing and the rigs, kept as
// each is chosen; each Heroine's rig by her soul id; and salvage by part (§8).
import { viewBond, type World } from '@luismlorenzana/uma-engine'
import { describe, expect, it } from 'vitest'
import { begin, keepable, MISSIONS, rpg, salvage, seatsOf, type Mission, type Part, type RpgCommand, type RpgState, type Tile, type UnitSetup } from './index'

const world = { random: () => () => 0.37, bond: (her: string) => viewBond(her, { tier: null, bar: 0 }) } as unknown as World
const FIVE = ['a1', 'a2', 'a3', 'a4', 'a5']
const apply = (s: RpgState, c: RpgCommand) => rpg.apply(s, c, world).state
const BOARD = 'dry-lock', seats = seatsOf(BOARD), rigOf = (seat: string) => MISSIONS[BOARD]!.units.find((u) => u.id === seat)!.rig!

describe('the briefing', () => {
  it('keeps its seats, landing and rigs as each is chosen, through a close, and goes in on them', () => {
    const party = [...FIVE].reverse(), kit = { [seats[0]!]: { core: 'light' as const } }
    let s = apply(rpg.start(world), { type: 'rpg/brief', encounter: BOARD, party, landing: 0, kit })
    expect(s.briefing).toEqual({ encounter: BOARD, party, landing: 0, kit })
    // Where each of the five is dropped is the briefing's too (#396's marked tiles).
    const dropped = apply(rpg.start(world), { type: 'rpg/brief', encounter: BOARD, party, landing: 0, drop: { [seats[0]!]: [1, 7] } })
    expect(dropped.briefing?.drop).toEqual({ [seats[0]!]: [1, 7] })
    const back = JSON.parse(JSON.stringify(s)) as RpgState
    expect(back.briefing).toEqual(s.briefing)
    s = apply(back, { type: 'rpg/begin', encounter: BOARD, party: back.briefing!.party, kit: back.briefing!.kit })
    expect(s.briefing).toBeUndefined()
    expect([s.fight!.who[seats[0]!], s.fight!.kit]).toEqual(['a5', kit])
  })
  it('refuses one that isn’t this board’s: the wrong number going, the same one twice, or nowhere to come down', () => {
    expect(() => apply(rpg.start(world), { type: 'rpg/brief', encounter: BOARD, party: FIVE.slice(0, 4), landing: 0 })).toThrow('who this briefing sends')
    expect(() => apply(rpg.start(world), { type: 'rpg/brief', encounter: BOARD, party: ['a1', 'a1', 'a2', 'a3', 'a4'], landing: 0 })).toThrow('who this briefing sends')
    expect(() => apply(rpg.start(world), { type: 'rpg/brief', encounter: BOARD, party: FIVE, landing: 9 })).toThrow('nowhere else')
  })
})

describe('her rig', () => {
  it('is kept by her soul id as she goes out, whole and without her Chip, for her next Hangar', () => {
    const kit = { [seats[1]!]: { legs: 'hovers' as const } }
    const s = apply(rpg.start(world), { type: 'rpg/begin', encounter: BOARD, party: FIVE, kit })
    expect(s.rigs).toEqual(Object.fromEntries(seats.map((seat, i) => { const { chip: _, ...rig } = { ...rigOf(seat), ...kit[seat] }; return [FIVE[i]!, rig] })))
    // A board where the rigs can't change keeps nothing.
    expect(apply(rpg.start(world), { type: 'rpg/begin', encounter: 'last-lift', party: ['a1'], terms: { opening: 'short' } }).rigs).toBeUndefined()
  })
})

describe('salvage, by part (§8)', () => {
  const HP: Record<Part, number> = { core: 30, left: 12, right: 12, legs: 14 }
  const rig = (id: string, side: 'crew' | 'foe', at: Tile): UnitSetup => ({ id, side, at, face: side === 'crew' ? 'N' : 'S', hp: HP, arms: { left: null, right: 'rifle' }, charge: 0, move: 4, climb: 1, every: 100, first: 0, reactions: [] })
  const board: Mission = { id: 'test', heights: Array.from({ length: 7 }, () => '0000000'), blocked: [], cover: [], units: [rig('a', 'crew', [3, 6]), rig('x', 'foe', [1, 0]), rig('y', 'foe', [5, 0])], counts: [], goal: { kind: 'cancel', count: 'none' }, rewinds: 1 }
  it('offers each whole arm by itself, so two rifles left whole can both come home', () => {
    const s = begin(board, 1).state
    for (const id of ['x', 'y']) s.units.find((u) => u.id === id)!.kneels = true
    expect(salvage(s)).toEqual(['arm/rifle', 'arm/rifle'])
    expect(keepable(salvage(s), ['arm/rifle', 'arm/rifle'])).toBe(true)
    expect(keepable(['arm/rifle'], ['arm/rifle', 'arm/rifle'])).toBe(false)
    expect(keepable(['arm/rifle', 'arm/rifle', 'arm/rifle'], ['arm/rifle', 'arm/rifle', 'arm/rifle'])).toBe(false)
  })
})
