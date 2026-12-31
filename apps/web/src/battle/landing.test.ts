// Dropping the five at the briefing (docs/rpg/definition.md §3, "Where they come down"): a tap moves one of them onto a marked tile, or
// swaps her with whoever's there, and whatever the map hands the fight is a drop the rules take.
import { dropped, landingsFor, markedTiles, MISSIONS, prepare, unitOf } from '@cyber/rules/battle'
import { expect, it } from 'vitest'
import { moved } from './ui/landing'

const m = MISSIONS['the-sweep']!

it('moves her onto an empty marked tile, or swaps her with whoever’s on it', () => {
  const way = landingsFor(m)[0], [a, b] = Object.keys(way) as [string, string], spare = markedTiles(m, 0, 2).at(-1)!
  expect(moved(way, a, spare)).toEqual({ ...way, [a]: spare })
  expect(moved(way, a, way[b]!)).toEqual({ ...way, [a]: way[b], [b]: way[a] })
})
it('hands the fight a drop the rules take, on either landing', () => {
  for (const landing of [0, 1]) {
    const way = landingsFor(m)[landing]!, [a] = Object.keys(way) as [string], spare = markedTiles(m, landing, 2).at(-1)!
    const drop = moved(dropped(m, landing, {}, 2), a, spare)
    const f = prepare('the-sweep', 1, {}, undefined, undefined, { landing, drop, rooms: ['flight-deck'] })
    expect([unitOf(f.state, a).x, unitOf(f.state, a).z]).toEqual([...spare])
  }
})
