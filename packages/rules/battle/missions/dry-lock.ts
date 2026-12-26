// The dry lock (docs/rpg/definition.md §5 and §17): a hauler is filling with people, and its gate has to hold until it goes.
// All five, two levels, a Lieutenant with a cannon, and a water gate that opens behind you. Proved in `dry-lock.test.ts`.
import { rigged } from '../rig'
import type { Mission, Rig, Signature, Tile, UnitSetup } from '../types'

/** One of the five, in the rig she comes with. The Hangar can change all of it (`rig.ts`). */
const five = (id: string, at: Tile, first: number, signature: Signature, rig: Rig): UnitSetup => rigged({ id, signature, side: 'crew', at, face: 'E', first, charge: 1, reactions: ['join', 'cover', 'counter'], charged: true, arms: { left: null, right: null }, hp: { core: 1, left: 1, right: 1, legs: 1 }, move: 0, climb: 0, every: 100 }, rig)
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
    five('her', [2, 1], 0, { shape: 'line', twist: 'later' }, { core: 'frame', left: null, right: 'rifle', legs: 'walkers', back: 'launcher' }),
    five('blade', [3, 3], 15, { shape: 'leap', twist: 'arms' }, { core: 'frame', left: null, right: 'blade', legs: 'walkers', back: 'thruster' }),
    five('gun', [1, 3], 30, { shape: 'swap', twist: 'shelter' }, { core: 'frame', left: 'shield', right: 'machine-gun', legs: 'walkers', back: 'bulwark' }),
    five('net', [2, 4], 45, { shape: 'mark', twist: 'spill' }, { core: 'frame', left: null, right: 'scattergun', legs: 'walkers', back: 'deck' }),
    five('med', [1, 2], 60, { shape: 'field', twist: 'mend' }, { core: 'frame', left: null, right: 'maul', legs: 'walkers', back: 'med' }),
    { ...GUARD, id: 'front-1', at: [6, 3], face: 'W', arms: { left: 'shield', right: 'machine-gun' }, first: 50 },
    { ...GUARD, id: 'front-2', at: [7, 5], face: 'W', arms: { left: 'shield', right: 'machine-gun' }, first: 65 },
    { ...GUARD, ...LIGHT, id: 'front-3', at: [8, 4], face: 'W', arms: { left: null, right: 'blade' }, first: 75 },
    { ...GUARD, ...LIGHT, id: 'high', at: [8, 0], face: 'W', arms: { left: null, right: 'rifle' }, first: 85 },
    { ...GUARD, id: 'lieutenant', tier: 'lieutenant', at: [9, 3], face: 'W', hp: { core: 48, left: 20, right: 18, legs: 24 }, arms: { left: 'plate', right: 'cannon' }, charge: 1, first: 95, reactions: [], retreats: true },
    { ...GUARD, id: 'boat-1', at: [3, 6], face: 'W', arms: { left: 'shield', right: 'machine-gun' }, first: 255, arrives: true },
    { ...GUARD, ...LIGHT, id: 'boat-2', at: [4, 6], face: 'W', arms: { left: null, right: 'blade' }, first: 265, arrives: true },
    { ...GUARD, id: 'boat-3', at: [2, 6], face: 'W', arms: { left: 'shield', right: 'machine-gun' }, first: 275, arrives: true },
    { ...GUARD, id: 'late-1', at: [10, 4], face: 'W', arms: { left: 'shield', right: 'machine-gun' }, first: 155, arrives: true },
    { ...GUARD, ...LIGHT, id: 'late-2', at: [10, 1], face: 'W', arms: { left: null, right: 'blade' }, first: 160, arrives: true },
  ],
  counts: [{ id: 'cannon', unit: 'lieutenant', part: 'right', at: 290, tiles: [], line: 10, power: 46 }],
  goal: { kind: 'hold', unit: 'gate', until: 500 },
  // Two fewer of them on Story. On Hard there's a third wave with the second, and she lines the cannon up again.
  fewer: ['front-3', 'late-2'],
  more: [
    { ...GUARD, id: 'late-3', at: [10, 3], face: 'W', arms: { left: 'shield', right: 'machine-gun' }, first: 165, arrives: true },
    { ...GUARD, ...LIGHT, id: 'late-4', at: [10, 5], face: 'W', arms: { left: null, right: 'rifle' }, first: 170, arrives: true },
  ],
  again: [{ id: 'cannon-2', unit: 'lieutenant', part: 'right', at: 430, tiles: [], line: 10, power: 46 }],
  landing: [[1, 2]],
  changes: [{ id: 'water', at: 240, flood: BASIN }],
  switches: [{ id: 'cable', at: [7, 1], cost: 1, does: 'live' }, { id: 'crane', at: [4, 1], cost: 1, does: 'drop', tiles: [[6, 3], [6, 4]] }],
  orders: 2,
  above: {
    guns: [{ id: 'landing', at: 70, shells: { tiles: [[1, 2], [2, 1], [1, 3], [2, 3], [3, 3], [2, 4], [1, 4], [3, 2]], power: 12 } }, { id: 'landing-2', at: 170, shells: { tiles: [[1, 2], [2, 2], [3, 2], [1, 3], [2, 3], [3, 3], [1, 4], [2, 4], [3, 4]], power: 12 } }],
    tail: [{ id: 'way-out', at: 330, shells: { tiles: [[0, 3], [1, 3]], power: 7 } }, { id: 'way-out-2', at: 430, shells: { tiles: [[0, 3], [1, 3]], power: 7 } }],
    relay: [
      { side: 'foe', id: 'turret-1', at: [7, 0], face: 'W', hp: { core: 8, left: 0, right: 6, legs: 8 }, arms: { left: null, right: 'rifle' }, charge: 0, move: 0, climb: 0, every: 100, first: 55, reactions: [], steady: true, machine: true },
      { side: 'foe', id: 'turret-2', at: [9, 1], face: 'W', hp: { core: 8, left: 0, right: 6, legs: 8 }, arms: { left: null, right: 'rifle' }, charge: 0, move: 0, climb: 0, every: 100, first: 90, reactions: [], steady: true, machine: true },
    ],
    hangar: ['late-1', 'late-2'],
    ledge: { her: [3, 0], net: [3, 1], blade: [5, 1] },
  },
  hangar: true,
  bar: 15,
  rewinds: 3,
}
