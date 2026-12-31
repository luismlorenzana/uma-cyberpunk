// Every room on the ship, in one model (docs/ship.md, "The rooms"): where it comes from, who's in it, and what it does in a fight or on the
// bridge. The deck draws and walks these, the battle reads its rooms from them, and Life's ship spots are placed in them. Names on screen
// are the deck's own words; a pack's place names come in through `place/<id>` where it has them.
import { ROOMS_FREED, type Room } from '@cyber/rules/battle'

export type RoomId = 'bridge' | 'cabins' | 'office' | 'mess' | 'bay' | 'garden' | 'gym' | 'observation' | Room
export interface ShipRoom {
  id: RoomId
  title: string
  /** Aboard from the start; fitted as each pair arrives; or sent by a freed capital, in the rules' order (`ROOMS_FREED`). */
  from: 'start' | 'fitting' | 'freed'
  /** Life's ship spots whose people are in this room while it's open. */
  spots: readonly string[]
  /** What it does in a fight or on the bridge, as the crew's own deck plan says it. */
  does?: string
}

export const ROOMS: readonly ShipRoom[] = [
  { id: 'bridge', title: 'Bridge', from: 'start', spots: ['bridge'], does: 'Where sorties are flown from' },
  { id: 'cabins', title: 'Cabins', from: 'start', spots: [] },
  { id: 'office', title: 'Your cabin', from: 'start', spots: [] },
  { id: 'mess', title: 'Mess', from: 'start', spots: ['mess'], does: 'A meal together' },
  // The launch bay holds whoever works where a freed room will be, until it comes.
  { id: 'bay', title: 'Launch bay', from: 'start', spots: ['workshop', 'engine-room', 'battery', 'flight-deck'], does: 'The boat ashore, and the cutters' },
  { id: 'garden', title: 'Garden', from: 'fitting', spots: ['garden'] },
  { id: 'gym', title: 'Gym', from: 'fitting', spots: ['gym'] },
  { id: 'observation', title: 'Lookout', from: 'fitting', spots: ['observation'] },
  // Life's battery and flight deck work spots (uma-life 5.8.0, uma-platform #479) fill these two.
  { id: 'battery', title: 'Battery', from: 'freed', spots: ['battery'], does: 'Strike from orbit: one of your Orders on the ground' },
  { id: 'med-bay', title: 'Med bay', from: 'freed', spots: ['medbay'], does: 'Pull her out: one of your Orders on the ground' },
  { id: 'flight-deck', title: 'Flight deck', from: 'freed', spots: ['flight-deck'], does: 'Drop a wall: one of your Orders on the ground, and two more tiles to land on' },
  { id: 'workshop', title: 'Workshop', from: 'freed', spots: ['workshop'], does: 'Every part of every rig a Mark better' },
  { id: 'reactor', title: 'Reactor', from: 'freed', spots: ['engine-room'], does: 'A Power more every round on the bridge' },
]
export const roomOf = (id: string): ShipRoom | undefined => ROOMS.find((r) => r.id === id)

/** Which rooms are open: those aboard from the start, the ones fitted, and the ones the freed capitals have sent. */
export function openRooms(fitted: readonly string[], freed: readonly Room[]): RoomId[] {
  return ROOMS.filter((r) => r.from === 'start' || (r.from === 'fitting' && fitted.includes(r.id)) || (r.from === 'freed' && freed.includes(r.id as Room))).map((r) => r.id)
}
/** Where somebody Life has at a ship spot is: the open room that spot belongs to, the latest it was given to first (a freed Workshop
 * takes the workshop's people from the launch bay), and the cabins otherwise. */
export function roomFor(spot: string, open: readonly RoomId[]): RoomId {
  const holders = ROOMS.filter((r) => r.spots.includes(spot) && open.includes(r.id))
  return holders.at(-1)?.id ?? 'cabins'
}
/** The rooms the freed capitals send, in the rules' order, for whoever reads them by count. */
export const FREED_ROOMS: readonly Room[] = ROOMS_FREED
