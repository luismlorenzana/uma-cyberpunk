// The few words a fight needs, in one place, and the names of things as the player sees them.
import { setupOf, type ArmId, type From, type Mission, type Part, type State } from '@cyber/rpg'
import { seatOf } from './cast'

const ARM: Record<ArmId, string> = { rifle: 'Rifle arm', 'machine-gun': 'Gun arm', blade: 'Blade arm', shield: 'Shield arm', plate: 'Plate', cannon: 'Cannon arm' }
export function partName(m: Mission, id: string, part: Part): string {
  if (part === 'core') return 'Core'
  if (part === 'legs') return 'Legs'
  const held = setupOf(m, id).arms[part]
  return held ? ARM[held] : 'Free arm'
}
export function fromName(m: Mission, id: string, from: From): string {
  if (from === 'front') return 'From the front'
  if (from === 'back') return 'From behind'
  const held = setupOf(m, id).arms[from]
  const side = held === 'cannon' ? 'cannon' : held === 'shield' || held === 'plate' ? 'shield' : 'gun'
  return `From ${setupOf(m, id).fixed ? 'its' : 'her'} ${side} side`
}
export const FOUND: Readonly<Record<string, { name: string; line: string }>> = {
  'arm/shield': { name: 'Shield arm', line: 'You left it whole, so it’s yours.' },
  'arm/machine-gun': { name: 'Gun arm', line: 'You left it whole, so it’s yours.' },
}
/** How many more turns the player has before the count lands, if nobody stands still. */
export function turnsLeft(s: State, id: string): number {
  const count = s.counts.find((c) => c.id === id)
  if (!count) return 0
  return s.units.reduce((n, u) => {
    const setup = setupOf(s.mission, u.id)
    if (u.kneels || setup.side !== 'crew') return n
    return n + Math.max(0, Math.ceil((count.at - u.next) / setup.every))
  }, 0)
}
export const nameOf = (id: string) => seatOf(id).name

// --- The radio. One short line the first time something matters, eight words at most (§5). Stand-in lines until the
// stand-in story's own land; the crane hand is from the port and isn't on any roster.
export interface Line { who: string; says: string }
export type Moment = 'start' | 'first-look' | 'turned' | 'held' | 'both' | 'joins' | 'wrong-side' | 'answered' | 'late' | 'won'
export const LINES: Readonly<Record<Moment, Line>> = {
  start: { who: 'her', says: 'Captain? It’s aiming at the lift.' },
  'first-look': { who: 'hand', says: 'Shield’s on her left. Not on her right.' },
  turned: { who: 'hand', says: 'She’s showing me her back.' },
  held: { who: 'her', says: 'Holding. I’ll come in on yours.' },
  both: { who: 'hand', says: 'Tough. It’ll take both of us.' },
  joins: { who: 'hand', says: 'Right behind you.' },
  'wrong-side': { who: 'her', says: 'All shield from here. Try round the side.' },
  answered: { who: 'her', says: 'She had one saved for that.' },
  late: { who: 'her', says: 'We won’t make it. Take that back?' },
  won: { who: 'her', says: 'So. Who are you?' },
}
