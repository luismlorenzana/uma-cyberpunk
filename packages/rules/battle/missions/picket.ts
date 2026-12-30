// Their ships (docs/rpg/definition.md §13 and docs/bridge.md): the picket over the dry lock, and a keel ship over each capital. What you
// break up here isn't there when you land.
import type { Picket, Ward } from '../bridge'
import { WAYS } from '../foes'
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
const KEEL_TUNE: Readonly<Record<System, { keel: number; guns: number; tail: number; launches: readonly number[]; ward: Ward }>> = {
  // A plain fighting ship, over the relief convoy coming in: hold it through.
  arclight: { keel: 48, guns: 10, tail: 7, launches: [1, 3, 5], ward: { cue: 'convoy', hp: 24, rule: 'hold' } },
  // Lighter guns, and her fighters out in four rounds of the six, over the lane the tenders keep: break her guns before she shuts it.
  nacre: { keel: 50, guns: 9, tail: 6, launches: [1, 2, 4, 5], ward: { cue: 'lane', hp: 24, rule: 'guns' } },
  // The heaviest guns of the five, so the second heaviest keel (on 40, firing at it alone landed), over the shelters' evacuation: hold
  // the ferry through.
  cindervale: { keel: 52, guns: 11, tail: 8, launches: [2, 4], ward: { cue: 'evacuation', hp: 22, rule: 'hold' } },
  // The heaviest keel, and the guns that hit least, over the survey's approach: break her guns before she finds the shuttle.
  'far-meridian': { keel: 54, guns: 9, tail: 6, launches: [1, 4], ward: { cue: 'survey', hp: 22, rule: 'guns' } },
  // A heavy stern, and her fighters later, over the cutter you're escorting: hold it through.
  virelai: { keel: 46, guns: 9, tail: 9, launches: [2, 3, 5], ward: { cue: 'escort', hp: 24, rule: 'hold' } },
}
/** `warship-arclight`: the keel ship over a capital, flown before its Herald (Act II). She doesn't run: she stays and fights, and nobody
 * boards her until her keel breaks. Each is the sortie of one of the canon's cues: something of yours is out there too. */
export function warship(system: System): Picket {
  const t = KEEL_TUNE[system]
  return { id: `warship-${system}`, rounds: 6, hp: { guns: 24, tail: 20, hangar: 22, relay: 16, engines: 24 }, launches: t.launches, runs: [], rewinds: 3, keel: t.keel, guns: { guns: t.guns, tail: t.tail }, ward: t.ward, way: WAYS[`${system}.inner`]! }
}
export const WARSHIPS: readonly Picket[] = SYSTEMS.map(warship)

/** The first crossing, covered (Act III): a picket over the gate while the first of you go through. Break her guns before she finds the
 * crossing, and the five go down to the lock with it safe. */
export const CROSSING: Picket = {
  id: 'crossing',
  rounds: 5,
  hp: { guns: 20, tail: 16, hangar: 18, relay: 12, engines: 18 },
  launches: [1, 3],
  runs: [2, 4],
  rewinds: 3,
  ward: { cue: 'crossing', hp: 22, rule: 'guns' },
  // The third act's picket can't be seen from far, until you're near enough to be shot at (docs/bridge.md, "Their ways").
  way: 'unseen',
}

/** Every sortie there is, by its id, and the board the five go down to after it (docs/bridge.md). */
export const PICKETS: Readonly<Record<string, { picket: Picket; below: string }>> = {
  [PICKET.id]: { picket: PICKET, below: 'dry-lock' },
  [CROSSING.id]: { picket: CROSSING, below: 'the-gate' },
  ...Object.fromEntries(SYSTEMS.map((system, i) => [WARSHIPS[i]!.id, { picket: WARSHIPS[i]!, below: `capital-${system}` }])),
}
