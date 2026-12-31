// The rooms the freed places have given the ship (docs/rpg/definition.md §3, and the ship's one model of its rooms, docs/ship.md): one for
// each capital freed, in the rules' order. They're worked out from the story each time, so nothing extra is kept. A freed room gives its
// Order, or its Workshop or Reactor effect, only while it's active: with a hand at her post there, and lit (docs/ship.md, "Rooms that need
// a hand").
import type { Room } from '@cyber/rules/battle'
import type { Library, StoryState } from '@luismlorenzana/uma-engine'
import { activeRooms, type Economy } from '../ship/economy'
import { FREED_ROOMS } from '../ship/rooms'
import { freed, systemsOf, type Ship } from '../ship/ship'

export async function roomsFor(library: Library, story: StoryState | undefined): Promise<Room[]> {
  const systems = await systemsOf(library).catch(() => [])
  return FREED_ROOMS.slice(0, systems.filter((s) => freed(s, story)).length)
}

/** Of the rooms the freed places gave, those that arm a fight today: active, with a hand at her post and the Power to run. */
export function armed(rooms: readonly Room[], ship: Pick<Ship, 'posts'> | undefined, stores: Economy | undefined, day: number): Room[] {
  const on = activeRooms(ship?.posts, stores, day)
  return rooms.filter((r) => on.includes(r))
}
