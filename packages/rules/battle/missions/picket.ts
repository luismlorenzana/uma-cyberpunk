// Their ships (docs/rpg/definition.md §13 and docs/bridge.md): the picket over the dry lock, and a keel ship over each capital. What you
// break up here isn't there when you land.
import type { Picket, Ward } from '../bridge'
import { WAYS, type Way } from '../foes'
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

/** The later acts' sorties (docs/bridge.md, "The later acts' sorties"), each flown before the board it's over. A Reach's arrival is its
 * system's keel ship with her outer people's way in place of the inner (only the far meridian's does anything up here), something of
 * yours out there as over the capital; the Concord's the same ship with the inner way and a heavier keel; the Hush's a picket with her
 * outer people's way where it plays on the bridge, and something of yours; the Palinode's a keel ship of her own, with something of
 * yours. A step up in keel and guns with nothing to protect made a Reach's and the Concord's ships unlandable: nothing broke her in time. */
export const LATER_STEP = { concord: 2 } as const
export function reach(system: System): Picket {
  const { way: _, ...w } = warship(system), way = WAYS[`${system}.outer`]
  return { ...w, id: `reach-${system}`, ...(way ? { way } : {}) }
}
export function concord(system: System): Picket {
  const w = warship(system)
  return { ...w, id: `concord-${system}`, keel: w.keel! + LATER_STEP.concord }
}
const BRIDGE_WAYS: readonly string[] = ['seal', 'decoy', 'shrug', 'freeze', 'unlit', 'unseen']
export function hushOf(system: System, i: number): Picket {
  const way = WAYS[`${system}.outer`], wards = [...WARSHIPS.map((w) => w.ward!), CROSSING.ward!].filter((w) => w.rule === 'guns')
  return { ...CROSSING, id: `hush-${system}`, way: way && BRIDGE_WAYS.includes(way) ? way : 'unseen', ward: wards[i % wards.length]! }
}
export const PALINODE: Picket = { ...warship('arclight'), id: 'palinode', keel: 52, guns: { guns: 10, tail: 7 }, launches: [1, 3, 5], ward: { cue: 'escort', hp: 24, rule: 'hold' } }
delete (PALINODE as { way?: unknown }).way

/** Every sortie there is, by its id, and the board the five go down to after it (docs/bridge.md). */
export const PICKETS: Readonly<Record<string, { picket: Picket; below: string }>> = {
  [PICKET.id]: { picket: PICKET, below: 'dry-lock' },
  [CROSSING.id]: { picket: CROSSING, below: 'the-gate' },
  ...Object.fromEntries(SYSTEMS.map((system, i) => [WARSHIPS[i]!.id, { picket: WARSHIPS[i]!, below: `capital-${system}` }])),
  // The later acts': each Reach's arrival and the Palinode's over the expedition's approach, the Concord's over each inner Queen's board,
  // the Hush's over each of its boards.
  ...Object.fromEntries(SYSTEMS.flatMap((system, i) => [
    [`reach-${system}`, { picket: reach(system), below: 'the-approach' }],
    [`concord-${system}`, { picket: concord(system), below: `queen-${system}-inner` }],
    [`hush-${system}`, { picket: hushOf(system, i), below: `hush-${system}` }],
  ])),
  palinode: { picket: PALINODE, below: 'the-approach' },
}

/** Patrols (docs/bridge.md, "Patrols"): the deck's own sortie, flown again after its first. Each comes with one of the six ways the bridge
 * plays, in turn, and every second one with something of yours out there too: the cues won by breaking her guns before she gets it, in
 * turn. A picket runs in rounds two and four, so holding something through her was no fight (random orders landed over half of those).
 * Six patrols and it starts again. Nobody goes down after one. */
export const PATROL_WAYS: readonly Way[] = ['seal', 'decoy', 'shrug', 'freeze', 'unlit', 'unseen']
export const PATROL_WARDS: readonly Ward[] = [...WARSHIPS.map((w) => w.ward!), CROSSING.ward!].filter((w) => w.rule === 'guns')
export const PATROL = /^patrol-(\d+)$/
export function patrol(n: number): Picket {
  const way = PATROL_WAYS[(n - 1) % PATROL_WAYS.length]!, ward = n % 2 === 0 ? PATROL_WARDS[(n / 2 - 1) % PATROL_WARDS.length] : undefined
  return { ...PICKET, id: `patrol-${n}`, way, ...(ward && { ward }) }
}
/** Any sortie by its id, a patrol's included, and the board below it, if there is one. */
export function sortieAt(id: string): { picket: Picket; below?: string } | undefined {
  const n = PATROL.exec(id)?.[1]
  return PICKETS[id] ?? (n && Number(n) > 0 ? { picket: patrol(Number(n)) } : undefined)
}
