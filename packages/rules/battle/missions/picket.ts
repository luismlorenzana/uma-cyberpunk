// The picket (docs/rpg/definition.md §13 and §17): one patrol ship over the dry lock. What you break up here isn't there
// when you land.
import type { Picket } from '../bridge'

export const PICKET: Picket = {
  id: 'picket',
  rounds: 5,
  hp: { guns: 18, tail: 15, hangar: 18, relay: 12, engines: 18 },
  launches: [1, 3],
  runs: [2, 4],
  rewinds: 3,
}

/** Every sortie there is, by its id, and the board the five go down to after it (docs/bridge.md). */
export const PICKETS: Readonly<Record<string, { picket: Picket; below: string }>> = { [PICKET.id]: { picket: PICKET, below: 'dry-lock' } }
