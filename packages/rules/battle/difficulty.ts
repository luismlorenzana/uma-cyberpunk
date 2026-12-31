// Story, Standard and Hard (docs/rpg/definition.md §14), and what the ship lets the Captain say (§12). Both change a mission before
// it starts, and never anybody's health. So do the briefing's plan and, on the second of two linked boards, what the first five
// managed (docs/operations.md). The one thing that does touch health is what an Operation's earlier board left (`carried`, §3).
import { STORY_LATER } from './tuning'
import { returned, slotOf } from './foes'
import { twistOn, type BoardTwist } from './twist'
import { dropped, type Drop } from './landing'
import { RpgError, type Link, type Managed, type Mark, type Mission, type Order, type Part, type State, type UnitSetup } from './types'

export type Difficulty = 'story' | 'standard' | 'hard'
/** The rooms the freed places give the ship (docs/rpg/definition.md §3): three give the Captain something to say, the Workshop the
 * next Mark of parts, and the Reactor a Power more on the bridge. */
export type Room = 'battery' | 'flight-deck' | 'med-bay' | 'workshop' | 'reactor'
/** What else the ship brings to a sortie (docs/ship.md, "The ship's stores"): a fit bought for the bridge (`plating`, `armour`, `condenser`),
 * a point of wear the parts haven't mended yet (`worn`, once for each), and half rations in the galley (`lean`). */
/** What the ship brings to a sortie (docs/ship.md, "The ship's stores"): fits bought, wear unmended, half rations, and a meal at the
 * galley's table since the last (`fed`: a Power more in its first round, half rations turned round). */
export type Fit = 'plating' | 'armour' | 'condenser' | 'worn' | 'lean' | 'fed'
/** What the bridge reads of the ship: its rooms, and its fits. */
export type Aboard = Room | Fit
export const ROOM_ORDER = { battery: 'strike-from-orbit', 'flight-deck': 'drop-a-wall', 'med-bay': 'pull-her-out' } as const satisfies Partial<Record<Room, Order['kind']>>
/** Each capital freed sends the ship one room, in this order (docs/rpg/definition.md §3). */
export const ROOMS_FREED: readonly Room[] = ['battery', 'med-bay', 'flight-deck', 'workshop', 'reactor']
const orderOf = (r: Room): Order['kind'] | undefined => (ROOM_ORDER as Partial<Record<Room, Order['kind']>>)[r]
/** Whatever the Workshop's turned out: every part of everyone's rig a Mark better, up to the last. */
const shopped = (u: UnitSetup): UnitSetup => {
  if (!u.rig || u.side !== 'crew') return u
  const at = (p: Part): Mark => Math.min(4, (u.rig!.marks?.[p] ?? 1) + 1) as Mark
  return { ...u, rig: { ...u.rig, marks: { core: at('core'), left: at('left'), right: at('right'), legs: at('legs') } } }
}

/** The terms a fight's on: chosen at the briefing, and the same all through it. */
export interface Terms {
  /** The opening board is pinned too, so a save can finish on the same rules. */
  opening?: 'original' | 'short' | 'mirrored'
  difficulty?: Difficulty
  rooms?: readonly Room[]
  /** What the foes who come back remember, by slot (`scars`). */
  scars?: Readonly<Record<string, Part>>
  /** Where they come down: the board's first landing or its second (`landingsFor`). */
  landing?: number
  /** Where each of the five was dropped, by seat, on the landing's marked tiles (`dropped`). Whoever isn't here comes down where the
   * landing starts her. */
  drop?: Drop
  /** On the second of two linked boards, what the first five managed. */
  before?: Managed
  /** Who she is: the named foes the story sends, by slot (`castOn`). */
  cast?: readonly string[]
  /** Which of a contract's twists it is this time: how often it's been won (`twisted`). */
  variation?: number
  /** Inside an Operation, what each of them brings from its earlier board, by seat (docs/rpg/definition.md §3, "What carries"). */
  carried?: Readonly<Record<string, Worn>>
  /** The Operation's stop gave everybody full Charge. */
  full?: true
  /** A story board shared by many parties, as this one meets it (`twistOn`, docs/rpg/definition.md §6, "Twists"). */
  twist?: BoardTwist
}
/** What a Heroine brings from an earlier board of the same Operation: the parts still broken, and the Charge she had left. */
export interface Worn { broken: readonly Part[]; charge: number }

/** A contract as it is this time (definition §3, "Short"): its next twist, round and round. */
export function twisted(m: Mission, n = 0): Mission {
  const all = m.variations
  if (!all?.length) return m
  const v = all[n % all.length]!
  return { ...m, units: [...m.units, ...(v.more ?? [])], ...(v.prizes && { prizes: v.prizes }), ...(v.floor && { floor: v.floor }) }
}

/** The board with the story's own named foes on it (docs/foes.md, "Who's on the board"). A board's built for one of a people's
 * Lieutenants, or Heralds: each slot the story sends takes the place of the board's own of the same people and rank, so the name, the
 * picture and what she remembers of you are hers. Whoever it sends that the board hasn't room for stays home. */
export function castOn(m: Mission, slots: readonly string[] = []): Mission {
  const left = [...slots]
  if (!left.length) return m
  const units = m.units.map((u) => {
    const own = u.slot ? slotOf(u.slot) : null
    const i = own ? left.findIndex((k) => { const s = slotOf(k); return s?.people === own.people && s.rank === own.rank }) : -1
    return i < 0 ? u : { ...u, slot: left.splice(i, 1)[0]! }
  })
  return { ...m, units }
}

/** What the first five managed, when their board is over. */
export function managed(s: State): Managed {
  if (!s.over) throw new RpgError('It isn’t over yet.')
  const beaten = s.units.filter((u) => (u.kneels || u.left) && s.mission.units.find((x) => x.id === u.id)!.side === 'foe').map((u) => u.id)
  return { won: s.over.won, used: [...s.used], beaten, found: [...s.found] }
}
const holds = ({ when }: Link, b: Managed) => (when === 'won' ? b.won : 'used' in when ? b.used.includes(when.used) : 'beaten' in when ? b.beaten.includes(when.beaten) : b.found.includes(when.found))

/** The second board as the first five left it. */
export function linked(m: Mission, before: Managed): Mission {
  if (!m.after) throw new RpgError(`${m.id} isn’t the second of two.`)
  const on = m.after.links.filter((l) => holds(l, before)), all = <K extends 'without' | 'open'>(k: K) => new Set(on.flatMap((l) => l[k] ?? []))
  const without = all('without'), open = all('open'), charge = on.reduce((n, l) => n + (l.charge ?? 0), 0), dark = Math.max(m.dark ?? 0, ...on.map((l) => l.dark ?? 0))
  return {
    ...m,
    units: m.units.filter((u) => !without.has(u.id)).map((u) => (charge && u.side === 'crew' && !u.fixed && !u.ward ? { ...u, charge: u.charge + charge } : u)),
    switches: (m.switches ?? []).filter((w) => !open.has(w.id)),
    ...(dark && { dark }),
  }
}

/** Where the five come down: the landing chosen, and each of them where she was dropped on its marked tiles (docs/rpg/definition.md
 * §3, "Landing"). `extra` is how many marked tiles the landing has beyond its five. */
function landed(m: Mission, landing = 0, drop?: Drop, extra = 0): Mission {
  if (!landing && !drop) return m
  const at = dropped(m, landing, drop, extra)
  return { ...m, units: m.units.map((u) => (at[u.id] ? { ...u, at: at[u.id]! } : u)) }
}
/** The board the five land on: its twist, and on the second of two linked boards what the first five left. The briefing marks its
 * landings on this, as the fight does. */
export const landingBoard = (first: Mission, { before, variation, twist }: Terms = {}): Mission => { const own = twistOn(twisted(first, variation), twist); return before ? linked(own, before) : own }

/** Some terminals are theirs too (docs/rpg/definition.md §4): from the second act on, every terminal on their half of the board, past the
 * middle line between the five and them, is theirs to throw as well, unless the board keeps it the crew's (`ours`). A terminal a Deck
 * works for the goal is never theirs, and neither is a contract's. */
export function theirs(m: Mission): Mission {
  // A contract isn't in an act: its terminals stay the crew's.
  if ((m.mark ?? 1) < 2 || m.variations || !m.switches?.length) return m
  const mean = (ts: readonly (readonly [number, number])[], i: 0 | 1) => ts.reduce((n, t) => n + t[i], 0) / Math.max(1, ts.length)
  const ours = m.units.filter((u) => u.side === 'crew' && !u.ward && !u.fixed).map((u) => u.at), them = m.units.filter((u) => u.side === 'foe' && !u.arrives).map((u) => u.at)
  if (!ours.length || !them.length) return m
  const i: 0 | 1 = Math.abs(mean(ours, 0) - mean(them, 0)) >= Math.abs(mean(ours, 1) - mean(them, 1)) ? 0 : 1
  const middle = (mean(ours, i) + mean(them, i)) / 2, theirSide = mean(them, i) > middle ? 1 : -1
  return { ...m, switches: m.switches.map((w) => (w.does !== 'hack' && !w.ours && (w.at[i] - middle) * theirSide > 0 ? { ...w, anyone: true as const } : w)) }
}

export function onTerms(first: Mission, terms: Terms = {}, extra = 0): Mission {
  const { difficulty = 'standard', rooms = [], scars = {}, landing, drop, cast } = terms
  // Their terminals are by the board's own middle line, before anybody's dropped, so where the five come down never moves it.
  const came = castOn(landed(theirs(landingBoard(first, terms)), landing, drop, extra), cast)
  const m: Mission = came.units.some((u) => u.again) ? { ...came, units: came.units.map((u) => (u.again ? returned(u, scars[u.slot!]) : u)) } : came
  const calls = rooms.flatMap((r) => orderOf(r) ?? []), shop = rooms.includes('workshop')
  const said: Mission = { ...m, ...(calls.length && { calls }), ...(shop && { units: m.units.map(shopped) }) }
  if (difficulty === 'story') return { ...said, temper: 'gentle', rewinds: Infinity, units: said.units.filter((u) => !m.fewer?.includes(u.id)), counts: m.counts.map((c) => ({ ...c, at: c.at + STORY_LATER })) }
  if (difficulty === 'hard') return { ...said, temper: 'fierce', rewinds: 1, units: [...said.units, ...(m.more ?? [])].map((u) => (u.side === 'foe' && !u.collar && !u.fixed ? { ...u, charge: u.charge + 1 } : u)), counts: [...m.counts, ...(m.again ?? [])] }
  return said
}
