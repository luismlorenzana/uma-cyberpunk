// Story, Standard and Hard (docs/rpg/definition.md §14), and what the ship lets the Captain say (§12). Both change a mission before
// it starts, and never anybody's health.
import { STORY_LATER } from './tuning'
import { returned } from './foes'
import type { Mission, Order, Part } from './types'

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
}

export function onTerms(first: Mission, { difficulty = 'standard', rooms = [], scars = {} }: Terms = {}): Mission {
  const m: Mission = first.units.some((u) => u.again) ? { ...first, units: first.units.map((u) => (u.again ? returned(u, scars[u.slot!]) : u)) } : first
  const said: Mission = rooms.length ? { ...m, calls: rooms.map((r) => ROOM_ORDER[r]) } : m
  if (difficulty === 'story') return { ...said, temper: 'gentle', rewinds: Infinity, units: m.units.filter((u) => !m.fewer?.includes(u.id)), counts: m.counts.map((c) => ({ ...c, at: c.at + STORY_LATER })) }
  if (difficulty === 'hard') return { ...said, temper: 'fierce', rewinds: 1, units: [...m.units, ...(m.more ?? [])].map((u) => (u.side === 'foe' && !u.collar && !u.fixed ? { ...u, charge: u.charge + 1 } : u)), counts: [...m.counts, ...(m.again ?? [])] }
  return said
}
