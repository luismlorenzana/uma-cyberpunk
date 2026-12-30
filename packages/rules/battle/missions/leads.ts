// The first release's three lead fights (docs/foes.md): the first court's two Lieutenants, one from each people, and the pair's
// Herald. Each is her people's way, made into a whole board. Proved in `leads.test.ts`.
import { atMark } from '../rig'
import type { Mission, Tile, UnitSetup } from '../types'
import { theFive } from './five'

const SOLDIER = { side: 'foe', hp: { core: 18, left: 8, right: 8, legs: 10 }, charge: 1, move: 3, climb: 1, every: 100, reactions: ['counter'] } as const satisfies Partial<UnitSetup>
const CHORUS = { ...SOLDIER, sings: true } as const satisfies Partial<UnitSetup>
const LIGHT = { hp: { core: 14, left: 6, right: 6, legs: 8 } } as const satisfies Partial<UnitSetup>
const GUNS = { left: 'shield', right: 'machine-gun' } as const, KNIFE = { left: null, right: 'blade' } as const, RIFLE = { left: null, right: 'rifle' } as const

/** `arclight.outer.lieutenant-1`. She picks one of you, and her cannon comes down on whoever she's picked and anybody beside her. */
export const CHALLENGE: Mission = {
  id: 'the-challenge',
  heights: [
    '1112222111',
    '1111221111',
    '0000000000',
    '0000000000',
    '0001100000',
    '0001100000',
    '0000000000',
    '0000000000',
  ],
  blocked: [[0, 4], [9, 4]],
  cover: [{ id: 'crate', at: [2, 3], hp: 10 }, { id: 'bales', at: [7, 5], hp: 10 }, { id: 'barrel', at: [5, 3], hp: 8, holds: 'oil' }],
  units: [
    ...theFive({ her: [[1, 7], 0], blade: [[4, 6], 15], gun: [[3, 7], 30], net: [[6, 7], 45], med: [[5, 7], 60] }, 'N'),
    { ...SOLDIER, id: 'lieutenant', slot: 'arclight.outer.lieutenant-1', tier: 'lieutenant', way: 'duel', at: [5, 1], face: 'S', hp: { core: 50, left: 18, right: 20, legs: 24 }, arms: { left: 'blade', right: 'cannon' }, move: 4, first: 40, retreats: true },
    { ...CHORUS, id: 'voice', tier: 'voice', way: 'duel', at: [4, 2], face: 'S', arms: GUNS, first: 55 },
    { ...CHORUS, id: 'left', way: 'duel', at: [2, 2], face: 'S', arms: GUNS, first: 65 },
    { ...CHORUS, ...LIGHT, id: 'high', way: 'duel', at: [7, 1], face: 'S', arms: RIFLE, first: 75 },
    { ...CHORUS, ...LIGHT, id: 'late-1', way: 'duel', at: [9, 2], face: 'W', arms: KNIFE, first: 215, arrives: true },
    { ...CHORUS, id: 'late-2', way: 'duel', at: [0, 2], face: 'E', arms: GUNS, first: 225, arrives: true },
  ],
  counts: [{ id: 'blow', unit: 'lieutenant', part: 'right', at: 290, tiles: [], on: 'duel', power: 40 }],
  goal: { kind: 'beat', unit: 'lieutenant', by: 700 },
  orders: 2,
  prizes: [{ id: 'core/reactor', at: [9, 0] }],
  fewer: ['late-2'],
  more: [{ ...CHORUS, id: 'right', way: 'duel', at: [6, 2], face: 'S', arms: GUNS, first: 60 }, { ...CHORUS, ...LIGHT, id: 'high-2', way: 'duel', at: [2, 1], face: 'S', arms: RIFLE, first: 70 }],
  again: [{ id: 'blow-2', unit: 'lieutenant', part: 'right', at: 490, tiles: [], on: 'duel', power: 40 }],
  hangar: true,
  bar: 15,
  rewinds: 3,
}

const WALL = 4, GAPS = [1, 5, 8]
/** `arclight.inner.lieutenant-1`. A wall with three ways through it. She shuts them one at a time, and her cannon's on the last. */
export const LAST_WAY: Mission = {
  id: 'the-last-way',
  heights: [
    '1122222211',
    '1111111111',
    '0000000000',
    '0000000000',
    '0000000000',
    '0000000000',
    '0000000000',
    '0000000000',
  ],
  blocked: Array.from({ length: 10 }, (_, x): Tile => [x, WALL]).filter(([x]) => !GAPS.includes(x)),
  exits: GAPS.map((x) => ({ id: `way-${x}`, tiles: [[x, WALL]] })),
  cover: [{ id: 'crate', at: [3, 2], hp: 10 }, { id: 'drum', at: [6, 2], hp: 8, holds: 'oil' }],
  units: [
    ...theFive({ her: [[4, 7], 10], blade: [[3, 6], 25], gun: [[5, 6], 40], net: [[6, 7], 55], med: [[2, 7], 70] }, 'N'),
    { ...SOLDIER, id: 'lieutenant', slot: 'arclight.inner.lieutenant-1', tier: 'lieutenant', way: 'seal', at: [4, 0], face: 'S', hp: { core: 60, left: 18, right: 20, legs: 22 }, arms: { left: 'rifle', right: 'cannon' }, first: 0, retreats: true },
    { ...CHORUS, id: 'voice', tier: 'voice', way: 'seal', at: [5, 3], face: 'S', arms: GUNS, first: 50 },
    { ...CHORUS, id: 'left', way: 'seal', at: [1, 3], face: 'S', arms: GUNS, first: 65 },
    { ...CHORUS, id: 'right', way: 'seal', at: [8, 3], face: 'S', arms: GUNS, first: 80 },
    { ...CHORUS, ...LIGHT, id: 'high', way: 'seal', at: [6, 1], face: 'S', arms: RIFLE, first: 90 },
    { ...CHORUS, ...LIGHT, id: 'late-1', way: 'seal', at: [0, 5], face: 'E', arms: KNIFE, first: 215, arrives: true },
    { ...CHORUS, ...LIGHT, id: 'late-2', way: 'seal', at: [9, 5], face: 'W', arms: RIFLE, first: 225, arrives: true },
  ],
  counts: [{ id: 'blow', unit: 'lieutenant', part: 'right', at: 290, tiles: [], on: 'exit', power: 30 }],
  goal: { kind: 'beat', unit: 'lieutenant', by: 700 },
  orders: 2,
  prizes: [{ id: 'legs/hovers', at: [0, 1] }],
  fewer: ['late-2'],
  more: [{ ...CHORUS, ...LIGHT, id: 'near', way: 'seal', at: [5, 5], face: 'S', arms: KNIFE, first: 45 }],
  again: [{ id: 'blow-2', unit: 'lieutenant', part: 'right', at: 490, tiles: [], on: 'exit', power: 30 }],
  hangar: true,
  bar: 15,
  rewinds: 3,
}

const third = (u: UnitSetup) => atMark(u, 3)
/** `arclight.outer.herald-1`, in the third act, with the Lieutenant you drove off back beside her. */
export const CONDUCTOR: Mission = {
  id: 'the-conductor',
  heights: [
    '11222222211',
    '11112221111',
    '11000000011',
    '10000000001',
    '00001110000',
    '00000000000',
    '00000000000',
    '00000000000',
  ],
  blocked: [[3, 3], [7, 3]],
  cover: [{ id: 'crate', at: [2, 5], hp: 14 }, { id: 'bales', at: [8, 5], hp: 14 }, { id: 'pipe', at: [5, 3], hp: 10, holds: 'water' }],
  units: [
    ...theFive({ her: [[3, 7], 0], blade: [[5, 6], 15], gun: [[4, 7], 30], net: [[7, 7], 45], med: [[6, 7], 60] }, 'N', 3),
    third({ ...SOLDIER, id: 'herald', slot: 'arclight.outer.herald-1', tier: 'herald', way: 'duel', at: [5, 1], face: 'S', hp: { core: 58, left: 22, right: 20, legs: 26 }, arms: GUNS, first: 50 }),
    third({ ...SOLDIER, id: 'back', slot: 'arclight.outer.lieutenant-1', tier: 'lieutenant', way: 'duel', again: true, at: [8, 2], face: 'S', hp: { core: 40, left: 16, right: 16, legs: 20 }, arms: { left: 'blade', right: 'cannon' }, move: 4, first: 85 }),
    third({ ...CHORUS, id: 'voice', tier: 'voice', way: 'duel', at: [5, 2], face: 'S', arms: GUNS, first: 60 }),
    third({ ...CHORUS, id: 'left', way: 'duel', at: [3, 2], face: 'S', arms: GUNS, first: 70 }),
    third({ ...CHORUS, ...LIGHT, id: 'high', way: 'duel', at: [2, 0], face: 'S', arms: RIFLE, first: 80 }),
    third({ ...CHORUS, ...LIGHT, id: 'late-1', way: 'duel', at: [0, 4], face: 'E', arms: KNIFE, first: 215, arrives: true }),
    third({ ...CHORUS, id: 'late-2', way: 'duel', at: [10, 4], face: 'W', arms: GUNS, first: 225, arrives: true }),
  ],
  counts: [{ id: 'blow', unit: 'back', part: 'right', at: 330, tiles: [], on: 'duel', power: 58 }],
  goal: { kind: 'beat', unit: 'herald', by: 900 },
  // The expedition's second board (docs/operations.md): if the first five cleared the approach, the second wave never comes, and if
  // they put current through the gantry on the way, everybody comes in with a Charge more.
  after: { from: 'the-approach', links: [{ when: 'won', without: ['late-1', 'late-2', 'late-3'] }, { when: { used: 'cable' }, charge: 1 }] },
  mark: 3,
  orders: 2,
  prizes: [{ id: 'arm/lance', at: [10, 2] }],
  fewer: ['late-2'],
  more: [third({ ...CHORUS, id: 'late-3', way: 'duel', at: [0, 5], face: 'E', arms: GUNS, first: 230, arrives: true })],
  again: [{ id: 'blow-2', unit: 'back', part: 'right', at: 530, tiles: [], on: 'duel', power: 58 }],
  hangar: true,
  bar: 25,
  rewinds: 3,
}
