// Contracts (docs/rpg/definition.md §3 and §5): short boards, optional and repeatable, a new twist each time. They're built of oil, water
// and live wires, and each has something the rules have that no story board stands on: Mutes walking a beat, a lift terminal, and an
// airlock's vacuum. Proved in `contracts.test.ts`.
import { atMark } from '../rig'
import type { Mark, Mission, Tile, UnitSetup } from '../types'
import { theFive } from './five'
import { GUNS, KNIFE, LIGHT, RIFLE, SOLDIER } from './last'

const MARK: Mark = 2
const theirs = (u: UnitSetup) => atMark(u, MARK)
/** A Mute (definition §7): one order you can read off it, no Charge, and it never answers. This one walks its beat, round and round,
 * and whoever's in reach of where it stops gets it. */
const mute = (id: string, beat: readonly Tile[], first: number, arms: UnitSetup['arms'] = { left: null, right: 'maul' }): UnitSetup =>
  theirs({ side: 'foe', id, machine: true, runs: 'march', beat, at: beat[0]!, face: 'S', hp: { core: 16, left: 8, right: 8, legs: 12 }, arms, charge: 0, move: 3, climb: 1, every: 100, first, reactions: [] })
const soldier = (u: Partial<UnitSetup> & Pick<UnitSetup, 'id' | 'at' | 'first'>): UnitSetup => theirs({ ...SOLDIER, face: 'S', arms: GUNS, ...u } as UnitSetup)

/** `contract-scrapyard`: a yard of scrap with oil on the ground and a cut cable live in it. Two Mutes walk their beat through it, and a
 * lift at the side takes whoever's on it up to the high ledge. */
export const SCRAPYARD: Mission = {
  id: 'contract-scrapyard',
  heights: ['2222111111', '2211110000', '1100000000', '0000000000', '0000000011', '0000000111', '0000000000', '0000000000'],
  blocked: [[5, 1]],
  cover: [{ id: 'crate', at: [2, 5], hp: 10 }, { id: 'pipe', at: [6, 3], hp: 10, holds: 'water' }, { id: 'drum', at: [3, 2], hp: 8, holds: 'oil' }],
  floor: { cables: [[7, 2]], lies: { oil: [[3, 4], [4, 4], [4, 3]] } },
  switches: [{ id: 'lift', at: [8, 7], cost: 1, does: 'lift', tiles: [[9, 6], [9, 7]], to: 2 }],
  units: [
    ...theFive({ her: [[3, 7], 0], blade: [[4, 6], 15], gun: [[2, 7], 30], net: [[5, 7], 45], med: [[1, 7], 60] }, 'N', MARK),
    mute('mute-1', [[2, 3], [2, 4], [5, 4], [5, 3]], 50),
    mute('mute-2', [[8, 1], [9, 1], [9, 3], [8, 3]], 70, { left: null, right: 'rifle' }),
    soldier({ id: 'boss', tier: 'voice', at: [1, 0], first: 55, sings: true }),
    soldier({ ...LIGHT, id: 'high', at: [3, 0], arms: RIFLE, first: 65, sings: true }),
    soldier({ ...LIGHT, id: 'late-1', at: [0, 4], face: 'E', arms: KNIFE, first: 215, arrives: true, sings: true }),
    soldier({ id: 'late-2', at: [9, 4], face: 'W', first: 235, arrives: true, sings: true }),
  ],
  counts: [],
  goal: { kind: 'clear', by: 450 },
  orders: 1,
  prizes: [{ id: 'legs/anchors', at: [0, 0] }],
  fewer: ['late-2'],
  more: [soldier({ ...LIGHT, id: 'late-3', at: [0, 5], face: 'E', arms: KNIFE, first: 225, arrives: true, sings: true })],
  variations: [
    {},
    { floor: { cables: [[2, 1]], lies: { oil: [[6, 4], [7, 4], [6, 5]] } }, prizes: [{ id: 'arm/flamer', at: [9, 0] }] },
    { floor: { cables: [[7, 2]], lies: { oil: [[5, 5], [6, 5], [6, 6]], water: [[2, 2], [3, 3]] } }, prizes: [{ id: 'core/reactor', at: [0, 0] }] },
  ],
  hangar: true,
  mark: MARK,
  bar: 10,
  rewinds: 3,
}

/** `contract-hold`: a cargo hold on one of their ships, catwalks either side. An airlock at the far end drags everybody in its line two
 * tiles toward it when it's thrown, and the Mutes guard the quartermaster. */
export const HOLD: Mission = {
  id: 'contract-hold',
  heights: ['2222222222', '1100000011', '1100000011', '0000000000', '0000000000', '0011001100', '0011001100', '0000000000'],
  blocked: [[0, 4]],
  cover: [{ id: 'crate', at: [4, 5], hp: 12 }, { id: 'crate-2', at: [5, 2], hp: 12 }, { id: 'barrel', at: [7, 3], hp: 8, holds: 'oil' }],
  switches: [{ id: 'airlock', at: [0, 3], cost: 1, does: 'airlock', tiles: [[1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [7, 4], [8, 4], [9, 4]] }],
  units: [
    ...theFive({ her: [[4, 7], 0], blade: [[5, 6], 15], gun: [[3, 7], 30], net: [[6, 7], 45], med: [[5, 7], 60] }, 'N', MARK),
    soldier({ id: 'quartermaster', tier: 'voice', at: [5, 0], arms: { left: 'shield', right: 'machine-gun' }, first: 50, sings: true, hp: { core: 44, left: 14, right: 14, legs: 16 } }),
    theirs({ side: 'foe', id: 'mute-1', machine: true, runs: 'guard', guards: 'quartermaster', at: [4, 1], face: 'S', hp: { core: 16, left: 8, right: 8, legs: 12 }, arms: { left: null, right: 'maul' }, charge: 0, move: 3, climb: 1, every: 100, first: 60, reactions: [] }),
    theirs({ side: 'foe', id: 'mute-2', machine: true, runs: 'guard', guards: 'quartermaster', at: [6, 1], face: 'S', hp: { core: 16, left: 8, right: 8, legs: 12 }, arms: { left: null, right: 'rifle' }, charge: 0, move: 3, climb: 1, every: 100, first: 70, reactions: [] }),
    soldier({ ...LIGHT, id: 'left', at: [1, 1], arms: RIFLE, first: 65, sings: true }),
    soldier({ id: 'late-1', at: [0, 5], face: 'E', first: 215, arrives: true, sings: true }),
    soldier({ ...LIGHT, id: 'late-2', at: [9, 5], face: 'W', arms: KNIFE, first: 225, arrives: true, sings: true }),
  ],
  counts: [],
  goal: { kind: 'beat', unit: 'quartermaster', by: 500 },
  orders: 1,
  prizes: [{ id: 'core/light', at: [9, 0] }],
  fewer: ['late-2'],
  more: [soldier({ ...LIGHT, id: 'right', at: [8, 1], arms: RIFLE, first: 75, sings: true })],
  variations: [
    {},
    { more: [soldier({ ...LIGHT, id: 'late-3', at: [9, 6], face: 'W', arms: KNIFE, first: 235, arrives: true, sings: true })], prizes: [{ id: 'arm/lance', at: [0, 0] }] },
    { floor: { lies: { oil: [[3, 3], [4, 3], [5, 3]] } }, prizes: [{ id: 'legs/hovers', at: [9, 0] }] },
  ],
  hangar: true,
  mark: MARK,
  bar: 10,
  rewinds: 3,
}

/** `contract-tanks`: a tank farm with water on the low ground, grating that carries current like water does, and a switch that puts it
 * live for a round. A Mute walks its beat across the wet. */
export const TANKS: Mission = {
  id: 'contract-tanks',
  heights: ['1112222111', '1110000111', '1000000001', '0000000000', '0000000000', '1000000001', '2100000012', '0000000000'],
  blocked: [[3, 3], [6, 3]],
  cover: [{ id: 'crate', at: [2, 6], hp: 10 }, { id: 'tank', at: [7, 5], hp: 12, holds: 'water' }, { id: 'drum', at: [4, 1], hp: 8, holds: 'oil' }],
  floor: { grating: [[4, 4], [5, 4], [4, 5], [5, 5]], lies: { water: [[3, 4], [6, 4], [3, 5], [6, 5], [4, 3], [5, 3]] } },
  switches: [{ id: 'current', at: [0, 3], cost: 1, does: 'live' }],
  units: [
    ...theFive({ her: [[3, 7], 0], blade: [[5, 6], 15], gun: [[4, 7], 30], net: [[6, 7], 45], med: [[2, 7], 60] }, 'N', MARK),
    mute('mute-1', [[2, 4], [5, 4], [7, 4], [7, 2], [4, 2], [2, 2]], 55),
    soldier({ id: 'boss', tier: 'voice', at: [5, 0], first: 50, sings: true }),
    soldier({ ...LIGHT, id: 'left', at: [1, 1], arms: RIFLE, first: 65, sings: true }),
    soldier({ id: 'right', at: [8, 1], first: 75, sings: true }),
    soldier({ ...LIGHT, id: 'late-1', at: [0, 5], face: 'E', arms: KNIFE, first: 215, arrives: true, sings: true }),
    soldier({ id: 'late-2', at: [9, 5], face: 'W', first: 225, arrives: true, sings: true }),
  ],
  counts: [],
  goal: { kind: 'clear', by: 450 },
  orders: 1,
  prizes: [{ id: 'arm/lance', at: [9, 0] }],
  fewer: ['late-2'],
  more: [soldier({ ...LIGHT, id: 'high', at: [5, 1], arms: RIFLE, first: 70, sings: true })],
  variations: [
    {},
    { more: [mute('mute-2', [[3, 6], [6, 6], [6, 5], [3, 5]], 65, { left: null, right: 'rifle' }), soldier({ ...LIGHT, id: 'late-3', at: [9, 6], face: 'W', arms: KNIFE, first: 245, arrives: true, sings: true })], prizes: [{ id: 'legs/runners', at: [0, 0] }] },
    { floor: { grating: [[2, 4], [3, 4], [6, 4], [7, 4]], lies: { water: [[4, 4], [5, 4], [4, 5], [5, 5]] } }, prizes: [{ id: 'core/plated', at: [9, 0] }] },
  ],
  hangar: true,
  mark: MARK,
  bar: 10,
  rewinds: 3,
}

export const CONTRACTS: readonly Mission[] = [SCRAPYARD, HOLD, TANKS]
