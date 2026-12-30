// The rooms the freed places give the ship (docs/rpg/definition.md §3): one for each capital freed, in the rules' order.
import { ROOMS_FREED } from '@cyber/rules/battle'
import type { Library, StoryState } from '@luismlorenzana/uma-engine'
import { expect, it } from 'vitest'
import { ROOMS } from '../ship/rooms'
import { roomsFor } from './rooms'

const parties = Object.fromEntries([1, 2, 3, 4].map((n) => [`party/${n}`, { number: n, members: [], home: n <= 2 ? 'place/one' : 'place/two', pair: Math.ceil(n / 2) }]))
const library = {
  find: async (id: string) => (parties[id] ? { data: parties[id] } : id.endsWith('/capital') ? { data: { steps: [{ scene: `${id}/scene` }] } } : undefined),
  place: async () => ({ name: 'A place' }),
} as unknown as Library
const played = (...scenes: string[]) => ({ played: scenes.map((scene) => ({ scene })) } as unknown as StoryState)

it('gives a room for each capital freed, in order, and none before', async () => {
  expect(await roomsFor(library, played())).toEqual([])
  expect(await roomsFor(library, played('home/place/one/capital/scene'))).toEqual(['battery'])
  expect(await roomsFor(library, played('home/place/one/capital/scene', 'home/place/two/capital/scene'))).toEqual(['battery', 'med-bay'])
})
it('reads them from the ship’s one model of its rooms, in the same order (docs/ship.md, "The rooms")', () => {
  expect(ROOMS.filter((r) => r.from === 'freed').map((r) => r.id)).toEqual([...ROOMS_FREED])
})
