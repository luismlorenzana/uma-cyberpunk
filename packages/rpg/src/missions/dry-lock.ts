// The dry lock (docs/rpg/definition.md §5 and §17): a hauler is filling with people, and its gate has to hold until it goes.
// All five, two levels, a Lieutenant with a cannon, and a water gate that opens behind you. Proved in `dry-lock.test.ts`.
import type { Mission, Tile, UnitSetup } from '../types'

const CREW = { side: 'crew', hp: { core: 30, left: 12, right: 12, legs: 14 }, charge: 1, move: 4, climb: 1, every: 100, reactions: ['join', 'cover', 'counter'], charged: true } as const satisfies Partial<UnitSetup>
const GUARD = { side: 'foe', hp: { core: 18, left: 8, right: 8, legs: 10 }, charge: 1, move: 3, climb: 1, every: 100, reactions: ['counter'] } as const satisfies Partial<UnitSetup>
const LIGHT = { hp: { core: 14, left: 6, right: 6, legs: 8 } } as const satisfies Partial<UnitSetup>
const HEIGHTS = [
  '22222221111',
  '11111111111',
  '11000000011',
  '11000000000',
  '11000000000',
  '11000000000',
  '11000000000',
] as const
/** The bottom of the lock, which fills when the water gate opens. */
const BASIN = HEIGHTS.flatMap((row, z) => [...row].flatMap((h, x): Tile[] => (h === '0' ? [[x, z]] : [])))

export const DRY_LOCK: Mission = {
  id: 'dry-lock',
  heights: HEIGHTS,
  blocked: [[5, 5], [7, 1], [4, 1]],
  cover: [{ id: 'crate', at: [4, 4], hp: 10 }, { id: 'bales', at: [6, 2], hp: 10 }],
  units: [
    { id: 'gate', side: 'crew', fixed: true, at: [0, 3], face: 'E', hp: { core: 46, left: 0, right: 0, legs: 0 }, arms: { left: null, right: null }, charge: 0, move: 0, climb: 0, every: 100, first: 0, reactions: [] },
    { ...CREW, id: 'her', at: [2, 1], face: 'E', arms: { left: null, right: 'rifle' }, first: 0 },
    { ...CREW, id: 'blade', at: [3, 3], face: 'E', arms: { left: null, right: 'blade' }, first: 15 },
    { ...CREW, id: 'gun', at: [1, 3], face: 'E', arms: { left: 'shield', right: 'machine-gun' }, first: 30 },
    { ...CREW, id: 'net', at: [2, 4], face: 'E', arms: { left: null, right: 'scattergun' }, first: 45 },
    { ...CREW, id: 'med', at: [1, 2], face: 'E', arms: { left: null, right: 'maul' }, first: 60 },
    { ...GUARD, id: 'front-1', at: [6, 3], face: 'W', arms: { left: 'shield', right: 'machine-gun' }, first: 50 },
    { ...GUARD, id: 'front-2', at: [7, 5], face: 'W', arms: { left: 'shield', right: 'machine-gun' }, first: 65 },
    { ...GUARD, ...LIGHT, id: 'front-3', at: [8, 4], face: 'W', arms: { left: null, right: 'blade' }, first: 75 },
    { ...GUARD, ...LIGHT, id: 'high', at: [8, 0], face: 'W', arms: { left: null, right: 'rifle' }, first: 85 },
    { ...GUARD, id: 'lieutenant', at: [9, 3], face: 'W', hp: { core: 48, left: 20, right: 18, legs: 24 }, arms: { left: 'plate', right: 'cannon' }, charge: 1, first: 95, reactions: [], retreats: true },
    { ...GUARD, id: 'boat-1', at: [3, 6], face: 'W', arms: { left: 'shield', right: 'machine-gun' }, first: 255, arrives: true },
    { ...GUARD, ...LIGHT, id: 'boat-2', at: [4, 6], face: 'W', arms: { left: null, right: 'blade' }, first: 265, arrives: true },
    { ...GUARD, id: 'boat-3', at: [2, 6], face: 'W', arms: { left: 'shield', right: 'machine-gun' }, first: 275, arrives: true },
    { ...GUARD, id: 'late-1', at: [10, 4], face: 'W', arms: { left: 'shield', right: 'machine-gun' }, first: 155, arrives: true },
    { ...GUARD, ...LIGHT, id: 'late-2', at: [10, 1], face: 'W', arms: { left: null, right: 'blade' }, first: 160, arrives: true },
  ],
  counts: [{ id: 'cannon', unit: 'lieutenant', part: 'right', at: 290, tiles: [], line: 10, power: 46 }],
  goal: { kind: 'hold', unit: 'gate', until: 500 },
  changes: [{ id: 'water', at: 240, flood: BASIN }],
  switches: [{ id: 'cable', at: [7, 1], cost: 1, does: 'live' }, { id: 'crane', at: [4, 1], cost: 1, does: 'drop', tiles: [[6, 3], [6, 4]] }],
  orders: 2,
  bar: 15,
  rewinds: 3,
}
