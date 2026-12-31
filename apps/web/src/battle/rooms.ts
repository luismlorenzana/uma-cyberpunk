// The rooms the freed places have given the ship (docs/rpg/definition.md §3, and the ship's one model of its rooms, docs/ship.md): one for
// each capital freed, in the rules' order. They're worked out from the story each time, so nothing extra is kept.
import type { Room } from '@cyber/rules/battle'
import type { Library, StoryState } from '@luismlorenzana/uma-engine'
import { FREED_ROOMS } from '../ship/rooms'
import { freed, systemsOf } from '../ship/ship'

export async function roomsFor(library: Library, story: StoryState | undefined): Promise<Room[]> {
  const systems = await systemsOf(library).catch(() => [])
  return FREED_ROOMS.slice(0, systems.filter((s) => freed(s, story)).length)
}
