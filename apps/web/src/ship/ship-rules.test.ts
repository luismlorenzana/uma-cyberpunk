// The ship's rules as the page has them (docs/ship.md, #405): what they refuse, what time they don't spend, where the ship puts in, and
// every number the page gives, held against its own value rather than its constant.
import { FITS, ROOMS_FREED } from '@cyber/rules/battle'
import type { StoryState, World } from '@luismlorenzana/uma-engine'
import { calendarOf, dateOf, isBack, keepCalendar, MAPS, portOn, STRANGER, type LifeState } from '@luismlorenzana/uma-life'
import { describe, expect, it } from 'vitest'
import { roster } from '../roster'
import { BUY, CUTTERS, economy, EXTRACTOR, hotspotsOf, PRICE, STORES, WORLDS, type Economy } from './economy'
import { ROOMS } from './rooms'
import { destinationOf, empty, ship, type Ship, type System } from './ship'
import { resting, working } from './watch'

const worldOf = (more: Record<string, unknown>) => ({ read: (id: string) => more[id], game: 'cyberpunk' }) as unknown as World
const story = (...scenes: string[]) => ({ played: scenes.map((scene) => ({ scene })) }) as unknown as StoryState
const start = () => economy.start(worldOf({}))
const apply = (s: Economy, c: Parameters<typeof economy.apply>[1], more: Record<string, unknown> = {}) => economy.apply(s, c, worldOf(more)).state as Economy
const hear = (s: Economy, e: unknown, more: Record<string, unknown> = {}) => economy.hear!(s, e as never, worldOf(more)) as Economy

describe('what the rules refuse', () => {
  it('surveys only a freed world', () => {
    expect(() => apply(start(), { type: 'economy/survey', world: 'nacre' })).toThrow('isn’t free')
    expect(apply(start(), { type: 'economy/survey', world: 'nacre' }, { story: story('home/nacre/capital') }).surveyed).toEqual(['nacre'])
  })
  it('never sends a resident out on a cutter', () => {
    expect(() => apply(start(), { type: 'stores/send', run: 'cutter', who: ['resident-1'] })).toThrow('resident')
    expect(apply(start(), { type: 'stores/send', run: 'cutter', who: ['crew-1'] }).away).toHaveLength(1)
  })
})

describe('where the ship puts in (docs/ship.md, docs/life.md "Watches and ports")', () => {
  it('on the third and sixth weekdays', () => {
    const days = Array.from({ length: 28 }, (_, i) => i + 1).filter((d) => portOn('cyberpunk', d))
    expect(new Set(days.map((d) => dateOf('cyberpunk', d).weekday))).toEqual(new Set([2, 5]))
    expect(days).toHaveLength(8)
  })
  const systems: System[] = [{ id: 'a', name: 'A', parties: [], last: 'a-end' }, { id: 'b', name: 'B', parties: [], last: 'b-end' }]
  const second = (day: number) => ({ day, part: 'second' }) as LifeState
  it('with dates alone, in turn through the free systems in roster order, two a week', () => {
    const ports = Array.from({ length: 14 }, (_, i) => i + 1).filter((d) => portOn('cyberpunk', d))
    const calls = ports.map((d) => destinationOf(systems, second(d), story('a-end', 'b-end'))?.id)
    expect(calls).toEqual(['a', 'b', 'a', 'b'])
    expect(destinationOf(systems, second(ports[0]!), story('b-end'))?.id).toBe('b')
  })
  it('when the calendar lists its ports, only that day’s', () => {
    const book = calendarOf('cyberpunk')
    try {
      keepCalendar('cyberpunk', { ...book, ports: ['B', 'A'] })
      const ports = Array.from({ length: 7 }, (_, i) => i + 1).filter((d) => portOn('cyberpunk', d))
      const named = ports.map((d) => portOn('cyberpunk', d))
      expect(ports.map((d) => destinationOf(systems, second(d), story('a-end', 'b-end'))?.name)).toEqual(named)
      expect(ports.map((d) => destinationOf(systems, second(d), story('a-end'))?.name)).toEqual(named.map((n) => (n === 'A' ? 'A' : undefined)))
    } finally { keepCalendar('cyberpunk', book) }
  })
})

describe('time the ship doesn’t spend', () => {
  const cast = Object.fromEntries(['a', 'b'].map((id) => [id, { party: 1 }]))
  const life = { ...roster.start({ game: 'cyberpunk', random: () => () => 0.3 } as unknown as World), cast, bonds: Object.fromEntries(Object.keys(cast).map((id) => [id, { ...STRANGER, aboard: true as const }])) }
  const more = { life, story: story('pair/1/boarding/scene'), stores: { have: { credits: 300, parts: 40 } } }
  it('posting, fitting, buying and readying the boat tell Life nothing: no day, no watch, no visit', () => {
    let s: Ship = empty
    for (const order of [{ type: 'ship/post', room: 'workshop', id: 'a' }, { type: 'ship/fit', room: 'garden' }, { type: 'ship/upgrade', fit: 'armour' }, { type: 'ship/ready' }] as const) {
      const out = ship.apply(s, order, worldOf(more))
      expect((out.events ?? []).filter((e) => e.type.startsWith('life/'))).toEqual([])
      s = out.state
    }
    expect([s.posts?.workshop?.id, s.rooms, s.fits, s.ready]).toEqual(['a', ['garden'], ['armour'], true])
  })
  it('charges nothing for a second of the same fit, or the same room', () => {
    const once = ship.apply(empty, { type: 'ship/upgrade', fit: 'plating' }, worldOf(more)).state
    expect(ship.apply(once, { type: 'ship/upgrade', fit: 'plating' }, worldOf(more)).events ?? []).toEqual([])
    const fitted = ship.apply(empty, { type: 'ship/fit', room: 'garden' }, worldOf(more)).state
    expect(ship.apply(fitted, { type: 'ship/fit', room: 'garden' }, worldOf(more)).events ?? []).toEqual([])
  })
  it('starts her count again when she’s moved to another post: three days, then a day’s rest, from the day she moved', () => {
    const fitted: Ship = { ...empty, rooms: ['garden'] }
    const posted = ship.apply(fitted, { type: 'ship/post', room: 'garden', id: 'a' }, worldOf({ ...more, life: { ...life, day: 10 } })).state
    const moved = ship.apply(posted, { type: 'ship/post', room: 'workshop', id: 'a' }, worldOf({ ...more, life: { ...life, day: 12 } })).state
    const post = moved.posts!.workshop!
    expect(post.since).toBe(12)
    expect([12, 13, 14, 15, 16].map((d) => [working(post, d), resting(post, d)])).toEqual([[true, false], [true, false], [true, false], [false, true], [true, false]])
  })
})

describe('the cutters', () => {
  it('come back after three days, or the next fight, and never fail', () => {
    let s = apply(start(), { type: 'stores/send', run: 'cutter', who: ['crew-1'] })
    for (let d = 2; d <= 3; d += 1) { s = hear(s, { type: 'life/day', day: d }); expect(isBack(STORES, s.away[0]!)).toBe(false) }
    s = hear(s, { type: 'life/day', day: 4 })
    expect(isBack(STORES, s.away[0]!)).toBe(true)
    const fought = hear(apply(start(), { type: 'stores/send', run: 'cutter', who: ['crew-1'] }), { type: 'battle/done', report: { encounter: 'the-sweep', won: false } })
    expect(isBack(STORES, fought.away[0]!)).toBe(true)
  })
  it('bring 4 parts and 6 credits each, and two can be out', () => {
    let s: Economy = { ...start(), have: { credits: 0, parts: 0, galley: 14 } }
    s = apply(s, { type: 'stores/send', run: 'cutter', who: ['crew-1'] })
    s = hear(s, { type: 'battle/done', report: { encounter: 'the-sweep', won: false } })
    expect(apply(s, { type: 'stores/gather' }).have).toMatchObject({ credits: 6, parts: 4 })
    expect(CUTTERS).toBe(2)
  })
})

describe('the page’s numbers, as numbers', () => {
  it('the stores: parts start at 8 and hold 40, credits 60 and 300, the galley 14 and 28', () => {
    expect(STORES.stores).toMatchObject({ parts: { start: 8, cap: 40 }, credits: { start: 60, cap: 300 }, galley: { start: 14, cap: 28 } })
    expect(apply({ ...start(), have: { credits: 300, parts: 38, galley: 14 } }, { type: 'economy/parts', amount: 10 }).have.parts).toBe(40)
  })
  it('a kept part breaks down for 3 parts, and sells for 10 credits', () => {
    expect(hear(start(), { type: 'rpg/parted', id: 'arm/shield', how: 'scrap' }).have.parts).toBe(8 + 3)
    expect(hear(start(), { type: 'rpg/parted', id: 'arm/shield', how: 'sell' }).have.credits).toBe(60 + 10)
    expect(PRICE).toMatchObject({ scrap: 3, sell: 10, galley: 3, part: 5 })
  })
  it('the fits: plating 2, armour 6, a condenser 1, wear 4 a point, never below 20, and what each costs', () => {
    expect(FITS).toMatchObject({ plating: 2, armour: 6, condenser: 1, worn: 4, wornFloor: 20 })
    expect(BUY).toEqual({ room: { credits: 40 }, plating: { credits: 60, parts: 8 }, armour: { credits: 60, parts: 8 }, condenser: { credits: 80, parts: 10 } })
  })
  it('an extractor 6 parts; two worlds rich in salvage, two in crops, one in trade; a salvage extractor’s haul brings parts', () => {
    expect(EXTRACTOR).toEqual({ parts: 6 })
    const rich = WORLDS.map((w) => hotspotsOf(w)[0]!.kind)
    expect([rich.filter((k) => k === 'salvage').length, rich.filter((k) => k === 'crops').length, rich.filter((k) => k === 'trade').length]).toEqual([2, 2, 1])
    const freed = { story: story('home/arclight/capital') }
    let s = apply(apply({ ...start(), have: { credits: 60, parts: 20, galley: 14 } }, { type: 'economy/survey', world: 'arclight' }, freed), { type: 'economy/extract', world: 'arclight', kind: 'salvage' }, freed)
    for (let d = 2; d <= 4; d += 1) s = hear(s, { type: 'life/day', day: d })
    s = apply(s, { type: 'stores/send', run: 'haul', who: ['crew-1'] })
    for (let d = 5; d <= 6; d += 1) s = hear(s, { type: 'life/day', day: d })
    expect(apply(s, { type: 'stores/gather' }).have.parts).toBe(20 - 6 + 2 * 5)
  })
})

describe('every room on one of Life’s spots (docs/ship.md, "The rooms")', () => {
  it('so the game has no room of its own to place through placeLife', () => {
    const spots = new Set(MAPS.cyberpunk.areas.find((a) => a.id === 'ship')!.spots.map((s) => s.id))
    for (const room of ROOMS) for (const spot of room.spots) expect([room.id, spots.has(spot)]).toEqual([room.id, true])
    expect(ROOMS.filter((r) => r.from === 'freed').map((r) => r.id)).toEqual([...ROOMS_FREED].sort((a, b) => ROOMS.findIndex((r) => r.id === a) - ROOMS.findIndex((r) => r.id === b)))
  })
})
