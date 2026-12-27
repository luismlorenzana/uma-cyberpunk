// The first fight (docs/rpg/definition.md §5): the end of her Errand. Four turns, two against two, and each turn teaches the
// one thing it needs. The board and its numbers are proved in `last-lift.test.ts`.
import type { Mission } from '../types'

export const LAST_LIFT: Mission = {
  id: 'last-lift',
  hintSide: true,
  heights: [
    '0011110',
    '0000000',
    '0000000',
    '0000000',
    '0000000',
    '0000000',
  ],
  // The lift, and the cannon's barrel pointing at it.
  blocked: [[0, 2], [1, 2], [2, 2]],
  cover: [{ id: 'crate', at: [5, 3], hp: 10 }],
  units: [
    { id: 'her', side: 'crew', at: [2, 5], face: 'N', hp: { core: 30, left: 12, right: 12, legs: 14 }, arms: { left: null, right: 'rifle' },
      charge: 1, move: 4, climb: 1, every: 100, first: 0, reactions: ['join'] },
    { id: 'hand', side: 'crew', local: true, at: [4, 5], face: 'N', hp: { core: 30, left: 12, right: 12, legs: 14 }, arms: { left: null, right: 'blade' },
      charge: 1, move: 7, climb: 1, every: 100, first: 66, reactions: ['join'] },
    { id: 'soldier', side: 'foe', at: [3, 4], face: 'S', hp: { core: 18, left: 8, right: 8, legs: 10 }, arms: { left: 'shield', right: 'machine-gun' },
      charge: 1, move: 3, climb: 1, every: 100, first: 33, reactions: ['counter'], guards: 'machine' },
    { id: 'machine', side: 'foe', fixed: true, at: [3, 2], face: 'W', hp: { core: 90, left: 40, right: 19, legs: 50 }, arms: { left: 'plate', right: 'cannon' },
      charge: 0, move: 0, climb: 0, every: 100, first: 0, reactions: [] },
  ],
  counts: [{ id: 'cannon', unit: 'machine', part: 'right', at: 199, tiles: [[0, 2]] }],
  goal: { kind: 'cancel', count: 'cannon' },
  rewinds: 3,
}

// Before #229. The saved turns of an unfinished game still need the old reach, damage and deadline.
export const ORIGINAL_LIFT: Mission = {
  ...LAST_LIFT,
  hintSide: false,
  units: LAST_LIFT.units.map(u => {
    if (u.id === 'hand') return { ...u, move: 4 }
    if (u.id === 'machine') return { ...u, hp: { ...u.hp, right: 35 } }
    return u
  }),
  counts: LAST_LIFT.counts.map(c => ({ ...c, at: 299 })),
}
