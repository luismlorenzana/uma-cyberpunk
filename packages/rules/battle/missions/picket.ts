// Their ships (docs/rpg/definition.md §13 and docs/bridge.md): the picket over the dry lock, and a keel ship over each capital. What you
// break up here isn't there when you land.
import type { Picket } from '../bridge'
import { SYSTEMS, type System } from './last'

export const PICKET: Picket = {
  id: 'picket',
  rounds: 5,
  hp: { guns: 18, tail: 15, hangar: 18, relay: 12, engines: 18 },
  launches: [1, 3],
  runs: [2, 4],
  rewinds: 3,
}

/** Each capital's keel ship is her own (`bridge.test.ts`): her keel, what her guns hit for, and when her fighters come. Each is set so
 * that no one order lands under her, random orders hardly ever do, and a plan does. */
const KEEL_TUNE: Readonly<Record<System, { keel: number; guns: number; tail: number; launches: readonly number[] }>> = {
  // A plain fighting ship.
  arclight: { keel: 48, guns: 10, tail: 7, launches: [1, 3, 5] },
  // Lighter guns, and her fighters out in four rounds of the six.
  nacre: { keel: 50, guns: 9, tail: 6, launches: [1, 2, 4, 5] },
  // The heaviest guns of the five, on the lightest keel.
  cindervale: { keel: 40, guns: 11, tail: 8, launches: [2, 4] },
  // The heaviest keel, and the guns that hit least.
  'far-meridian': { keel: 54, guns: 9, tail: 6, launches: [1, 4] },
  // A heavy stern, and her fighters later.
  virelai: { keel: 46, guns: 9, tail: 9, launches: [2, 3, 5] },
}
/** `warship-arclight`: the keel ship over a capital, flown before its Herald (Act II). She doesn't run: she stays and fights, and nobody
 * boards her until her keel breaks. */
export function warship(system: System): Picket {
  const t = KEEL_TUNE[system]
  return { id: `warship-${system}`, rounds: 6, hp: { guns: 24, tail: 20, hangar: 22, relay: 16, engines: 24 }, launches: t.launches, runs: [], rewinds: 3, keel: t.keel, guns: { guns: t.guns, tail: t.tail } }
}
export const WARSHIPS: readonly Picket[] = SYSTEMS.map(warship)

/** Every sortie there is, by its id, and the board the five go down to after it (docs/bridge.md). */
export const PICKETS: Readonly<Record<string, { picket: Picket; below: string }>> = {
  [PICKET.id]: { picket: PICKET, below: 'dry-lock' },
  ...Object.fromEntries(SYSTEMS.map((system, i) => [WARSHIPS[i]!.id, { picket: WARSHIPS[i]!, below: `capital-${system}` }])),
}
