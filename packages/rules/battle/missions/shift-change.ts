// Shift change (docs/rpg/definition.md §5), the cage car's first form: a Collared dockhand, four guards, the two who come to relieve
// them, and three of yours on a night platform. No chapter sends it; the cage car is this platform with all five.
// Somebody has to save two Charge and get to her back. Proved in `shift-change.test.ts`.
import type { Mission, UnitSetup } from '../types'

// They've come in quiet, with their rigs cold: no Charge yet, so nobody can open it on the first turn.
const CREW = { side: 'crew', hp: { core: 30, left: 12, right: 12, legs: 14 }, charge: 0, move: 4, climb: 1, every: 100, reactions: ['join', 'cover'], charged: true } as const satisfies Partial<UnitSetup>
const GUARD = { side: 'foe', hp: { core: 18, left: 8, right: 8, legs: 10 }, charge: 1, move: 3, climb: 1, every: 100, reactions: ['counter'], guards: 'dockhand' } as const satisfies Partial<UnitSetup>
const LIGHT = { hp: { core: 14, left: 6, right: 6, legs: 8 } } as const satisfies Partial<UnitSetup>

export const SHIFT_CHANGE: Mission = {
  id: 'shift-change',
  heights: [
    '1112222111',
    '1111001111',
    '0000000000',
    '0000000000',
    '0000000000',
    '0000000000',
    '0000000000',
  ],
  blocked: [[7, 5], [8, 5], [3, 5]],
  cover: [{ id: 'crate', at: [5, 4], hp: 10 }, { id: 'drum', at: [3, 2], hp: 10 }],
  units: [
    { ...CREW, id: 'her', at: [0, 3], face: 'E', arms: { left: null, right: 'rifle' }, first: 0 },
    { ...CREW, id: 'blade', at: [1, 5], face: 'E', arms: { left: null, right: 'blade' }, first: 20 },
    { ...CREW, id: 'gun', at: [0, 5], face: 'E', arms: { left: null, right: 'machine-gun' }, first: 40 },
    { id: 'dockhand', side: 'foe', at: [3, 3], face: 'E', hp: { core: 30, left: 12, right: 12, legs: 24 }, arms: { left: null, right: 'loader' },
      charge: 0, move: 3, climb: 1, every: 100, first: 90, reactions: [],
      collar: { march: 2, route: [[3, 3], [4, 3], [5, 3], [6, 3], [7, 3], [8, 3], [8, 2], [9, 2]] } },
    { ...GUARD, id: 'near', at: [2, 3], face: 'W', arms: { left: 'shield', right: 'machine-gun' }, first: 30, escort: true },
    { ...GUARD, id: 'far', at: [4, 4], face: 'W', arms: { left: 'shield', right: 'machine-gun' }, first: 60 },
    { ...GUARD, ...LIGHT, id: 'knife', at: [5, 2], face: 'W', arms: { left: null, right: 'blade' }, first: 70 },
    { ...GUARD, ...LIGHT, id: 'watch', at: [6, 0], face: 'S', arms: { left: null, right: 'rifle' }, first: 80 },
    // The next shift, on time. There's no clearing the platform: she has to be walked out.
    { ...GUARD, id: 'relief', at: [9, 4], face: 'W', arms: { left: 'shield', right: 'machine-gun' }, first: 260, arrives: true },
    { ...GUARD, ...LIGHT, id: 'relief-2', at: [9, 5], face: 'W', arms: { left: null, right: 'rifle' }, first: 290, arrives: true },
  ],
  counts: [],
  // On Story nobody's on the ledge and the second relief never comes. On Hard there's a fifth guard on the way out from the start.
  fewer: ['watch', 'relief-2'],
  more: [{ ...GUARD, id: 'back', at: [2, 5], face: 'W', arms: { left: 'shield', right: 'machine-gun' }, first: 50 }],
  goal: { kind: 'rescue', unit: 'dockhand', exit: [[0, 4], [0, 5]] },
  prizes: [{ id: 'legs/runners', at: [8, 1] }],
  bench: { arm: 'shield', side: 'left', seats: ['her', 'blade', 'gun'] },
  bar: 10,
  rewinds: 3,
}
