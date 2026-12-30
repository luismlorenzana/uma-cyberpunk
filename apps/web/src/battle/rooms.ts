// The rooms the freed places have given the ship (docs/rpg/definition.md §3): one for each capital freed, in the rules' order. They're
// worked out from the story each time, so nothing extra is kept.
import { ROOMS_FREED, type Room } from '@cyber/rules/battle'
import type { Library, StoryState } from '@luismlorenzana/uma-engine'
import { chart, freed } from '../ship/ship'

export async function roomsFor(library: Library, story: StoryState | undefined): Promise<Room[]> {
  const systems = await chart(library).catch(() => [])
  return ROOMS_FREED.slice(0, systems.filter((s) => freed(s, story)).length)
}
