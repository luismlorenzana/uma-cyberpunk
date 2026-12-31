// The ship's one model of its rooms (docs/ship.md, "The rooms"): the deck walks it, the battle reads its rooms from it, and every one of
// Life's ship spots is placed in it.
import { ROOMS_FREED } from '@cyber/rules/battle'
import { parsePlace, placesProblems } from '@luismlorenzana/uma-stage/place'
import { MAPS, SHIP } from '@luismlorenzana/uma-life'
import { expect, it } from 'vitest'
import { layout, roomOf, titles } from './decks'
import { openRooms, roomFor, ROOMS } from './rooms'

it('places every one of Life’s ship spots in a room, and names every room', () => {
  const spots = MAPS.cyberpunk.areas.find((a) => a.id === SHIP)!.spots.map((s) => s.id)
  for (const spot of spots) expect(ROOMS.some((r) => r.spots.includes(spot)), spot).toBe(true)
  for (const r of ROOMS) expect(titles[r.id], r.id).toBeTruthy()
  expect(ROOMS.filter((r) => r.from === 'freed').map((r) => r.id)).toEqual([...ROOMS_FREED])
  expect(ROOMS.filter((r) => r.from === 'freed').every((r) => r.does)).toBe(true)
})
it('opens what the freed capitals send as walkable rooms off a lower deck, with reciprocal doors', () => {
  for (let n = 0; n <= ROOMS_FREED.length; n += 1) {
    const sent = ROOMS_FREED.slice(0, n), decks = layout(['garden', 'gym', 'observation'], sent)
    expect(placesProblems([...decks.values()].map(parsePlace))).toEqual([])
    expect(decks.get('lower')?.doors.map((d) => d.id) ?? []).toEqual(n ? ['passage', ...sent] : [])
    for (const room of sent) expect(decks.get(room)!.doors.map((d) => d.id)).toEqual(['lower'])
  }
})
it('moves whoever works in a room the freed places sent into it, from wherever she was', () => {
  const at = (spot: string) => ({ heroine: 'a', area: 'ship', spot, doing: 'work', known: true, may: true } as const)
  expect([roomOf(at('workshop'), []), roomOf(at('engine-room'), []), roomOf(at('medbay'), [])]).toEqual(['bay', 'bay', 'cabins'])
  expect([roomOf(at('workshop'), [], [...ROOMS_FREED]), roomOf(at('engine-room'), [], [...ROOMS_FREED]), roomOf(at('medbay'), [], ['battery', 'med-bay'])]).toEqual(['workshop', 'reactor', 'med-bay'])
  expect(roomFor('gym', openRooms([], []))).toBe('cabins')
  // Life's battery and flight deck spots (uma-life 5.8.0): in the launch bay until those rooms come, then in them.
  expect([roomOf(at('battery'), []), roomOf(at('flight-deck'), [])]).toEqual(['bay', 'bay'])
  expect([roomOf(at('battery'), [], ['battery']), roomOf(at('flight-deck'), [], ['battery', 'med-bay', 'flight-deck'])]).toEqual(['battery', 'flight-deck'])
})
