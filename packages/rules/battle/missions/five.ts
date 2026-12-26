// The five who hold a mission's seats until the pack says who's going: a rig for each job, and a signature. Everything about them can
// be changed at the briefing (`battle.ts`).
import { rigged } from '../rig'
import type { Dir, Mark, Rig, Signature, Tile, UnitSetup } from '../types'

const SEATS = {
  her: { signature: { shape: 'line', twist: 'later' }, rig: { core: 'frame', left: null, right: 'rifle', legs: 'walkers', back: 'launcher' } },
  blade: { signature: { shape: 'leap', twist: 'arms' }, rig: { core: 'frame', left: null, right: 'blade', legs: 'walkers', back: 'thruster' } },
  gun: { signature: { shape: 'swap', twist: 'shelter' }, rig: { core: 'frame', left: 'shield', right: 'machine-gun', legs: 'walkers', back: 'bulwark' } },
  net: { signature: { shape: 'mark', twist: 'spill' }, rig: { core: 'frame', left: null, right: 'scattergun', legs: 'walkers', back: 'deck' } },
  med: { signature: { shape: 'field', twist: 'mend' }, rig: { core: 'frame', left: null, right: 'maul', legs: 'walkers', back: 'med' } },
} as const satisfies Record<string, { signature: Signature; rig: Rig }>
export type Seat = keyof typeof SEATS
export const FIVE = Object.keys(SEATS) as Seat[]

/** All five, where that mission has them start and when each has her first turn. In a later act their parts are of that Mark. */
export function theFive(places: Readonly<Record<Seat, readonly [at: Tile, first: number]>>, face: Dir, mark: Mark = 1): UnitSetup[] {
  return FIVE.map((id) => {
    const [at, first] = places[id], { signature, rig } = SEATS[id]
    return rigged({ id, signature, side: 'crew', at, face, first, charge: 1, reactions: ['join', 'cover', 'counter'], charged: true, arms: { left: null, right: null }, hp: { core: 1, left: 1, right: 1, legs: 1 }, move: 0, climb: 0, every: 100 },
      mark === 1 ? rig : { ...rig, marks: { core: mark, left: mark, right: mark, legs: mark } })
  })
}
