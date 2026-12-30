// Story, Standard and Hard (docs/rpg/definition.md §14), and what the ship lets the Captain say (§12). Both change a mission before
// it starts, and never anybody's health. So do the briefing's plan and, on the second of two linked boards, what the first five
// managed (docs/operations.md).
import { STORY_LATER } from './tuning'
import { returned } from './foes'
import { RpgError, type Link, type Managed, type Mission, type Order, type Part, type State } from './types'

export type Difficulty = 'story' | 'standard' | 'hard'
/** The rooms aboard that give the Captain something to say. */
export type Room = 'battery' | 'flight-deck' | 'med-bay'
export const ROOM_ORDER = { battery: 'strike-from-orbit', 'flight-deck': 'drop-a-wall', 'med-bay': 'pull-her-out' } as const satisfies Record<Room, Order['kind']>

/** The terms a fight's on: chosen at the briefing, and the same all through it. */
export interface Terms {
  /** The opening board is pinned too, so a save can finish on the same rules. */
  opening?: 'original' | 'short'
  difficulty?: Difficulty
  rooms?: readonly Room[]
  /** What the foes who come back remember, by slot (`scars`). */
  scars?: Readonly<Record<string, Part>>
  /** Where they come down: the mission's own start, or one of its other landings. */
  landing?: number
  /** On the second of two linked boards, what the first five managed. */
  before?: Managed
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

/** Where the five come down, by the plan. */
function landed(m: Mission, landing = 0): Mission {
  if (!landing) return m
  const at = m.landings?.[landing - 1]
  if (!at) throw new RpgError('There’s nowhere else to come down.')
  return { ...m, units: m.units.map((u) => (at[u.id] ? { ...u, at: at[u.id]! } : u)) }
}

export function onTerms(first: Mission, { difficulty = 'standard', rooms = [], scars = {}, landing, before }: Terms = {}): Mission {
  const came = landed(before ? linked(first, before) : first, landing)
  const m: Mission = came.units.some((u) => u.again) ? { ...came, units: came.units.map((u) => (u.again ? returned(u, scars[u.slot!]) : u)) } : came
  const said: Mission = rooms.length ? { ...m, calls: rooms.map((r) => ROOM_ORDER[r]) } : m
  if (difficulty === 'story') return { ...said, temper: 'gentle', rewinds: Infinity, units: m.units.filter((u) => !m.fewer?.includes(u.id)), counts: m.counts.map((c) => ({ ...c, at: c.at + STORY_LATER })) }
  if (difficulty === 'hard') return { ...said, temper: 'fierce', rewinds: 1, units: [...m.units, ...(m.more ?? [])].map((u) => (u.side === 'foe' && !u.collar && !u.fixed ? { ...u, charge: u.charge + 1 } : u)), counts: [...m.counts, ...(m.again ?? [])] }
  return said
}
