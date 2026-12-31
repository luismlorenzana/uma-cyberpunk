// Where the five come down (docs/rpg/definition.md §3, "Landing"; docs/operations.md, "Before and after"): two landings on every board,
// each a set of marked tiles; one more for each of the crew level's eight landing steps, and the Flight deck's two; nobody dropped off
// them; and a saved fight plays back from where they came down.
import { describe, expect, it } from 'vitest'
import { careful, CREW_MOST, crewHas, dropped, extraTiles, FLIGHT_DECK_TILES, GAINS, landersOf, landingsFor, markedTiles, MISSIONS, prepare, replay, same, step, unitOf, type Fight, type Tile } from './index'

const BOARDS = Object.values(MISSIONS).filter((m) => landersOf(m).length > 0)
const key = ([x, z]: Tile) => `${x},${z}`

describe('two landings on every board', () => {
  it.each(BOARDS.map((m) => [m.id]))('%s has two, apart, each with a tile a seat', (id) => {
    const m = MISSIONS[id]!, [first, second] = landingsFor(m), seats = landersOf(m).map((u) => u.id)
    expect(Object.keys(first).sort()).toEqual([...seats].sort())
    expect(Object.keys(second).sort()).toEqual([...seats].sort())
    for (const way of [first, second]) expect(new Set(Object.values(way).map(key)).size).toBe(seats.length)
    // Not the same tiles again: most of the five come down somewhere else.
    const moved = seats.filter((s) => !same(first[s]!, second[s]!)).length
    expect(moved).toBeGreaterThanOrEqual(Math.ceil(seats.length / 2))
  })
  it('keeps the board’s own second landing where it has one', () => {
    for (const m of BOARDS.filter((b) => b.landings?.length)) expect(landingsFor(m)[1]).toEqual(m.landings![0])
  })
})

describe('the marked tiles', () => {
  it('are a seat’s each at the first level, one more at each of the crew level’s eight landing steps, and two more with the Flight deck', () => {
    expect(GAINS.filter((g) => g === 'landing')).toHaveLength(8)
    const steps = Array.from({ length: CREW_MOST }, (_, i) => extraTiles(i + 1))
    expect(steps[0]).toBe(0)
    expect(steps.at(-1)).toBe(8)
    for (let level = 2; level <= CREW_MOST; level += 1) expect(extraTiles(level) - extraTiles(level - 1)).toBe(GAINS[level - 2] === 'landing' ? 1 : 0)
    expect(extraTiles(1, true)).toBe(FLIGHT_DECK_TILES)
    expect(crewHas(CREW_MOST).landing).toBe(8)
  })
  it.each(BOARDS.map((m) => [m.id]))('%s has room for every one of them, on both landings, all open and all apart', (id) => {
    const m = MISSIONS[id]!, seats = landersOf(m).length, most = extraTiles(CREW_MOST, true)
    for (const landing of [0, 1]) {
      const tiles = markedTiles(m, landing, most)
      expect(tiles).toHaveLength(seats + most)
      expect(new Set(tiles.map(key)).size).toBe(tiles.length)
      expect(markedTiles(m, landing).map(key)).toEqual(Object.values(landingsFor(m)[landing]!).map(key))
    }
  })
})

describe('dropping the five', () => {
  const m = MISSIONS['dry-lock']!, seats = landersOf(m).map((u) => u.id)
  it('puts each where she’s dropped on a marked tile, and refuses a tile off them or two on one', () => {
    const spare = markedTiles(m, 0, 1).at(-1)!
    expect(dropped(m, 0, { [seats[0]!]: spare }, 1)[seats[0]!]).toEqual(spare)
    expect(() => dropped(m, 0, { [seats[0]!]: spare }, 0)).toThrow('marked tile')
    expect(() => dropped(m, 0, { [seats[0]!]: landingsFor(m)[0][seats[1]!]! }, 0)).toThrow('one tile')
    expect(() => dropped(m, 0, { nobody: spare }, 1)).toThrow('one of the five')
  })
  it('lets the crew’s level and the Flight deck open the tiles a fight takes', () => {
    const spare = markedTiles(m, 0, 3).at(-1)!, terms = { drop: { [seats[0]!]: spare } }
    expect(() => prepare('dry-lock', 1, {}, undefined, undefined, terms)).toThrow('marked tile')
    const crew = Object.fromEntries(seats.map((s) => [s, { level: 7 }]))
    expect(extraTiles(7)).toBe(3)
    expect([unitOf(prepare('dry-lock', 1, {}, undefined, crew, terms).state, seats[0]!).x, unitOf(prepare('dry-lock', 1, {}, undefined, crew, terms).state, seats[0]!).z]).toEqual([...spare])
    const two = markedTiles(m, 0, FLIGHT_DECK_TILES).at(-1)!
    expect(() => prepare('dry-lock', 1, {}, undefined, undefined, { drop: { [seats[0]!]: two } })).toThrow('marked tile')
    expect(unitOf(prepare('dry-lock', 1, {}, undefined, undefined, { drop: { [seats[0]!]: two }, rooms: ['flight-deck'] }).state, seats[0]!).x).toBe(two[0])
  })
  it('plays a saved fight back from where they came down, on either landing', () => {
    for (const landing of [0, 1]) {
      const way = landingsFor(m)[landing]!, a = seats[0]!, b = seats[1]!, terms = { landing, drop: { [a]: way[b]!, [b]: way[a]! } }
      let f: Fight = prepare('dry-lock', 3, {}, undefined, undefined, terms)
      expect([unitOf(f.state, a).x, unitOf(f.state, a).z]).toEqual([...way[b]!])
      for (let i = 0; i < 12 && !f.state.over; i += 1) f = step(f, careful(0.85, 3)(f.state))
      expect(replay('dry-lock', 3, f.turns, {}, undefined, undefined, terms).state).toEqual(f.state)
    }
  })
})
