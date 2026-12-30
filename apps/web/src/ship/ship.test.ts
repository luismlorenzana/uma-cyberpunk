import type { StoryState, World } from '@luismlorenzana/uma-engine'
import { portOn, type LifeState } from '@luismlorenzana/uma-life'
import { parsePlace, placesProblems } from '@luismlorenzana/uma-stage/place'
import { expect, it } from 'vitest'
import { layout, roomOf } from './decks'
import { arrivals, canLand, destinationOf, empty, fittings, passengers, ship } from './ship'

// docs/ship.md
const story = (...ids: string[]) => ({ played: ids.map(scene => ({ scene })) } as StoryState)
it('waits for the pair and counts a replay only once', () => {
  const life = { cast: { a: { party: 1 }, b: { party: 2 }, c: { party: 3 } }, bonds: { a: { aboard: true } } } as unknown as LifeState
  const systems = [{ id: 'test', name: 'Test', parties: [{ number: 1, pair: 1 }, { number: 2, pair: 1 }] }]
  expect(passengers(life, arrivals(story('party/1/aboard/scene')), systems)).toEqual([])
  const both = arrivals(story('pair/1/boarding/scene', 'pair/1/boarding/scene'))
  expect(both.size).toBe(1)
  expect(passengers(life, both, systems)).toEqual(['a', 'b'])
})
it('fits once per arrival across reloads without spending time', () => {
  // A room costs credits now (docs/ship.md, "The ship's stores"), and there are enough.
  const world = { read: (id: string) => (id === 'stores' ? { have: { credits: 100 } } : story('pair/1/boarding/scene')) } as unknown as World
  const fit = { type: 'ship/fit', room: 'gym' } as const
  const { state } = ship.apply(empty, fit, world)
  expect(ship.apply(structuredClone(state), fit, world).state.rooms).toEqual(['gym'])
  expect(() => ship.apply(state, { ...fit, room: 'garden' }, world)).toThrow()
  expect(empty.rooms).toEqual([])
})
it('has reciprocal doors and walkable paths at every fitting level', () => {
  for (let n = 0; n <= fittings.length; n++) {
    const decks = layout(fittings.slice(0, n))
    expect(placesProblems([...decks.values()].map(parsePlace))).toEqual([])
    expect(decks.get('passage')!.doors).toHaveLength(4 + n)
  }
})
it('moves a visit to a newly opened room and follows her ashore', () => {
  const p = { heroine: 'a', area: 'ship', spot: 'gym', doing: 'free', known: true, may: true } as const
  expect(roomOf(p, [])).toBe('cabins')
  expect(roomOf(p, ['gym'])).toBe('gym')
  expect(roomOf({ ...p, area: 'port', spot: 'port-market' }, [])).toBe('market')
})
it('only lands with a ready boat at a free port twice in a week on second watch', () => {
  const ready = { ...empty, ready: true }
  const week = Array.from({ length: 7 }, (_, i) => ({ day: i + 1, part: 'second' } as LifeState))
  const calls = week.filter(life => canLand(life, ready, true))
  expect(calls).toHaveLength(2)
  for (const life of calls) {
    const systems = [{ id: 'test', name: 'Test', parties: [], last: 'end' }]
    expect(destinationOf(systems, life)).toBeUndefined()
    expect(destinationOf(systems, life, story('end'))).toEqual(systems[0])
    expect(portOn('cyberpunk', life.day)).toBeTruthy()
    expect(canLand(life, ready, false)).toBe(false)
    expect(canLand(life, empty, true)).toBe(false)
    expect(canLand({ ...life, part: 'first' }, ready, true)).toBe(false)
  }
})
