// The ground's promises (docs/rpg/definition.md §4): the whole chain happens at once, and it's the same for everybody.
import { describe, expect, it } from 'vitest'
import { cleared, lay, liveGround, type Floor, type Ground } from './index'
import type { Tile } from './types'

/** Eight by eight. `=` is grating, `#` a wall, `!` a cut cable, and the rest is floor. */
const floorOf = (rows: readonly string[] = []): Floor => {
  const at = ([x, z]: Tile) => rows[z]?.[x] ?? '.'
  return {
    open: (t) => t[0] >= 0 && t[1] >= 0 && t[0] < 8 && t[1] < 8 && at(t) !== '#', grating: (t) => at(t) === '=',
    cables: rows.flatMap((row, z) => [...row].flatMap((c, x): Tile[] => (c === '!' ? [[x, z]] : []))),
  }
}
const PLAIN = floorOf()
const where = (g: Ground, kind: string) => Object.entries(g).filter(([, p]) => p.kind === kind).map(([k]) => k).sort()
const keys = (tiles: readonly Tile[]) => tiles.map((t) => t.join()).sort()

describe('ground that changes', () => {
  it('lights a whole slick at once, and only what’s joined to it', () => {
    const oil = lay({}, PLAIN, [[1, 1], [2, 1], [2, 2], [5, 5]], 'oil', 0), lit = lay(oil, PLAIN, [[1, 1]], 'fire', 0)
    expect(where(lit, 'fire')).toEqual(['1,1', '2,1', '2,2'])
    expect(where(lit, 'oil')).toEqual(['5,5'])
  })
  it('burns bare floor only where it’s lit', () => { expect(where(lay({}, PLAIN, [[3, 3]], 'fire', 0), 'fire')).toEqual(['3,3']) })
  it('won’t burn on water, and a drowned fire smokes', () => {
    const wet = lay({}, PLAIN, [[0, 0]], 'water', 0)
    expect(lay(wet, PLAIN, [[0, 0]], 'fire', 0)).toEqual(wet)
    expect(where(lay(lay({}, PLAIN, [[0, 0], [1, 0]], 'fire', 0), PLAIN, [[0, 0]], 'water', 50), 'smoke')).toEqual(['0,0'])
  })
  it('burns for three rounds', () => {
    const lit = lay({}, PLAIN, [[3, 3]], 'fire', 40)
    expect(where(cleared(lit, 339), 'fire')).toEqual(['3,3'])
    expect(cleared(lit, 340)).toEqual({})
  })
  it('leaves oil and water until something changes them', () => {
    const g = lay(lay({}, PLAIN, [[0, 0]], 'oil', 0), PLAIN, [[5, 5]], 'water', 0)
    expect(cleared(g, 100_000)).toEqual(g)
  })
  it('runs current through all the water and grating it touches, and no further', () => {
    const floor = floorOf(['!..==...']), g = lay({}, floor, [[1, 0], [2, 0], [4, 1], [7, 0]], 'water', 0)
    expect(keys(liveGround(g, floor))).toEqual(['0,0', '1,0', '2,0', '3,0', '4,0', '4,1'])
  })
  it('stops current at a wall', () => {
    const floor = floorOf(['!.#.']), g = lay({}, floor, [[1, 0], [2, 0], [3, 0]], 'water', 0)
    expect(keys(liveGround(g, floor))).toEqual(['0,0', '1,0'])
    expect(where(g, 'water')).toEqual(['1,0', '3,0'])
  })
  it('lights oil the moment current reaches it, down the whole chain', () => {
    const floor = floorOf(['!.......']), oil = lay({}, floor, [[3, 0], [4, 0], [4, 1]], 'oil', 0)
    expect(where(oil, 'fire')).toEqual([])
    expect(where(lay(oil, floor, [[1, 0], [2, 0]], 'water', 0), 'fire')).toEqual(['3,0', '4,0', '4,1'])
  })
  it('lights every slick the current reaches', () => {
    const floor = floorOf(['...!....'])
    expect(where(lay({}, floor, [[1, 0], [2, 0], [4, 0]], 'oil', 0), 'fire')).toEqual(['1,0', '2,0', '4,0'])
  })
  it('never changes what it was given', () => {
    const oil = lay({}, PLAIN, [[1, 1], [2, 1]], 'oil', 0), was = JSON.stringify(oil)
    lay(oil, PLAIN, [[1, 1]], 'fire', 0)
    expect(JSON.stringify(oil)).toBe(was)
  })
})
