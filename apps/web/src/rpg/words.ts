// The names of things as the player sees them, in one place. What's said on the channel is in ./staging.
import { setupOf, type ArmId, type Charged, type From, type Mission, type Part } from '@cyber/rpg'
import { seatOf } from './cast'

const ARM: Record<ArmId, string> = { rifle: 'Rifle arm', 'machine-gun': 'Gun arm', scattergun: 'Scattergun arm', maul: 'Maul arm', blade: 'Blade arm', loader: 'Loader arm', shield: 'Shield arm', plate: 'Plate', cannon: 'Cannon arm' }
const SIDE: Partial<Record<ArmId, string>> = { cannon: 'cannon', maul: 'maul', shield: 'shield', plate: 'shield', blade: 'blade', loader: 'loader' }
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
  return `From ${setupOf(m, id).fixed ? 'its' : 'her'} ${held ? SIDE[held] ?? 'gun' : 'free'} side`
}
/** What a Charge buys on her own turn. */
export const CHARGED: Readonly<Record<Charged, { name: string; does: string }>> = {
  pin: { name: 'Pin', does: 'She can’t move next turn' },
  lunge: { name: 'Lunge', does: 'Two tiles further, past anyone' },
  hose: { name: 'Hose', does: 'Whoever’s beside her too' },
  blast: { name: 'Blast', does: 'Shoves her back a tile' },
  launch: { name: 'Launch', does: 'Shoves her back two tiles' },
}
export const FOUND: Readonly<Record<string, string>> = {
  'arm/shield': 'Shield arm', 'arm/machine-gun': 'Gun arm', 'arm/rifle': 'Rifle arm', 'arm/blade': 'Blade arm', 'arm/cannon': 'Cannon arm', 'arm/plate': 'Plate', 'legs/runners': 'Runners, for her Legs',
}
export const nameOf = (id: string) => seatOf(id).name
