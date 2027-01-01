import { partyPiece, type Library, type StoryState, type World } from '@luismlorenzana/uma-engine'
import { datesWith, PORT, portOn, SHIP, type LifeState, calendarOf, keepCalendar, STRANGER } from '@luismlorenzana/uma-life'
import { describe, expect, it } from 'vitest'
import { roster } from '../roster'
import { empty, ship, shoreLeave, systemsOf, type Ship } from './ship'
import { canSee, contact, exchangeAllowed, handFor, localDay, location, onDuty, openChannel, weekOf, type Bill } from './watch'
import { showing } from './whereabouts'

const id = (i: number) => 'crew-' + i
function make() {
  const crew = Array.from({ length: 10 }, (_, i) => id(i))
  const cast = Object.fromEntries(crew.map(key => [key, { party: 1 }]))
  const bonds = Object.fromEntries(crew.map(key => [key, { ...STRANGER, tier: 'friend' as const, aboard: true as const }]))
  const life = { ...roster.start({ game: 'cyberpunk', random: () => () => .3 } as unknown as World), cast, bonds }
  return { crew, life }
}

/** One system, with one party at home: freed once its capital's been played. */
const oneSystem = { find: async (id: string, kind: string) => kind === 'party' && id === partyPiece(1) ? { data: { number: 1, home: 'a', pair: 1 } } : undefined,
  place: async () => ({ name: 'A' }) } as unknown as Library
const freedA = { played: [{ scene: 'home/a/capital' }] } as unknown as StoryState
const worldOf = (more: Record<string, unknown>) => ({ read: (key: string) => more[key], game: 'cyberpunk' }) as unknown as World
/** A port day's second watch, and who Life has put ashore on it. */
function portDay() {
  const { life, crew } = make()
  const day = Array.from({ length: 14 }, (_, i) => i + 2).find(d => portOn('cyberpunk', d))!
  const at: LifeState = { ...life, day, part: 'second' }
  return { life: at, crew, ashore: crew.filter(id => location(at, id, undefined, true).area === PORT) }
}

describe('docs/life.md · two daylight watches and a night', () => {
  it('posts the pack week and both calls including over a season boundary', () => {
    const book = calendarOf('cyberpunk')
    try {
      keepCalendar('cyberpunk', { ...book, ports: ['A', 'B'], festivals: [{ season: 1, day: 1, id: 'test', name: 'Test day' }] })
      const week = weekOf({ ...make().life, day: 29 })
      expect(week).toHaveLength(7)
      expect(week[2]?.festival).toBe('Test day')
      expect(week.filter(d => d.port).map(d => d.port).sort()).toEqual(['A', 'B'])
      expect(week[2]?.when).toContain(book.seasons[1])
    } finally { keepCalendar('cyberpunk', book) }
  })

  it('opens every channel on Open Channel, Signal 16, to anyone you’ve met (docs/life.md, "The Captain’s own days")', () => {
    const days = Array.from({ length: 120 }, (_, i) => i + 1).filter(openChannel)
    expect(days).toHaveLength(1)
    const { life } = make(), id = 'far-away'
    const met = { ...life, cast: { ...life.cast, [id]: { party: 9 } }, bonds: { ...life.bonds, [id]: { ...STRANGER, tier: 'friend' as const } } }
    expect(contact({ ...met, day: days[0]! }, id)).toBe(true)
    expect(contact({ ...met, day: days[0]! + 1 }, id)).toBe(false)
    expect(contact({ ...met, day: days[0]!, bonds: { ...met.bonds, [id]: STRANGER } }, id)).toBe(false)
  })

  it('lets a save keep the day it freed a system once', () => {
    const { life } = make()
    life.day = 8
    const festival = localDay(life, 'a', 'A')!
    const next = roster.apply(life, { type: 'life/keep-day', festival }, { game: 'cyberpunk' } as World).state
    expect(weekOf(next)[0]?.festival).toBe('A')
    expect(localDay({ ...next, day: 11 }, 'a', 'A')).toBeUndefined()
  })

  it('exchanges equal shifts once, holds both visit paths to them and restores tomorrow', () => {
    const { life, crew } = make()
    const day = life.day
    const cover = crew.find(id => !onDuty(life, id))!
    const relieved = crew.find(id => onDuty(life, id))!
    const trade = { day, cover, relieved }
    const world = (save: Ship) => ({ read: (key: string) => key === 'ship' ? save : life, game: 'cyberpunk' }) as unknown as World
    const shift = (save: Ship) => ship.apply(save, { type: 'ship/exchange', exchange: trade }, world(save)).state
    const save = shift(empty)
    expect(() => shift(save)).toThrow()
    expect(exchangeAllowed({ ...life, visited: [cover] }, trade)).toBe(false)
    expect(exchangeAllowed({ ...life, part: 'second' }, trade)).toBe(false)
    expect(location(life, cover, { exchange: trade }).doing).toBe('work')
    expect(location(life, relieved, { exchange: trade }).doing).toBe('free')
    const visit = (who: string) => roster.apply(life, { type: 'life/visit', with: [who], as: 'talk' }, world(save)).state
    expect(() => visit(cover)).toThrow()
    expect(visit(relieved).visitsLeft).toBe(life.visitsLeft - 1)
    expect(canSee({ ...life, part: 'second' }, cover, { exchange: trade })).toBe(true)
    for (const who of crew) expect(onDuty(life, who, day + 1, { exchange: trade })).toBe(onDuty(life, who, day + 1))
  })

  it('lets her be lent a hand at her post on watch, the one visit there, and keeps going somewhere for ashore (docs/life.md)', () => {
    const { life, crew } = make()
    const world = (save: Ship) => ({ read: (key: string) => key === 'ship' ? save : life, game: 'cyberpunk' }) as unknown as World
    const duty = crew.find(id => onDuty(life, id))!, free = crew.find(id => !onDuty(life, id))!
    const visit = (who: string, as: 'talk' | 'hand' | 'outing') => () => roster.apply(life, { type: 'life/visit', with: [who], as }, world(empty))
    expect(visit(duty, 'talk')).toThrow('Lend her a hand')
    expect(visit(duty, 'hand')).not.toThrow('on watch')
    // Aboard, there's nowhere to go: going somewhere with her is going ashore, on a port day.
    expect(visit(free, 'outing')).toThrow('ashore')
  })
  it('stands the boat down at the day’s end', () => {
    const ready = { ...empty, ready: true }
    expect(ship.hear!(ready, { type: 'life/day', day: 2 } as never, {} as World)).toEqual({ ...ready, ready: false })
    expect(ship.hear!(empty, { type: 'life/day', day: 2 } as never, {} as World)).toBe(empty)
  })

  it('opens the channel after her own second part', () => {
    const { life } = make()
    const before = { ...life, bonds: {} }
    expect(contact(before, id(0))).toBe(false)
    const story = { played: [{ scene: 'heroine/crew-0/opening-2' }] } as StoryState
    expect(contact(before, id(0), story)).toBe(true)
    expect(contact(before, id(1), story)).toBe(false)
  })
})

// docs/life.md. Show only the activities the game can also start from this save.
it('keeps the watch and venue limits on both offers and restored selections', () => {
  const { life, crew } = make()
  const who = crew[0]!
  const duty = onDuty(life, who)
  const first: LifeState = {
    ...life, part: 'evening', at: SHIP,
    bonds: { ...life.bonds, [who]: { ...STRANGER, tier: 'dating', steps: 6, aboard: true } },
    cast: { [who]: { dates: [
      { n: 4, kind: 'walk', anyDay: true, availability: { schedule: 'on-duty', venue: 'ship' } },
      { n: 2, kind: 'walk', anyDay: true, availability: { schedule: 'off-duty', venue: 'ship' } },
      { n: 6, kind: 'night-out', anyDay: true, availability: { venue: 'port' } },
    ] } },
  }
  const offers = (s: LifeState) => datesWith(s, 'cyberpunk', who).map(d => d.n)
  const begin = (s: LifeState, date: number, story?: StoryState) => roster.apply(s, {
    type: 'life/evening', with: [who], as: 'date', date, early: true,
  }, worldOf({ story })).state
  expect(offers(first)).toEqual([duty ? 4 : 2])
  expect(() => begin(first, duty ? 2 : 4)).toThrow()
  const ashore = { ...first, at: PORT }
  expect(offers(ashore)).toEqual([])
  expect(() => begin(ashore, duty ? 4 : 2)).toThrow()
  expect(offers({ ...first, bonds: { [who]: { ...STRANGER, tier: 'dating', steps: 6 } } })).toEqual([])
  const day = Array.from({ length: 7 }, (_, i) => i + 1).find(d => portOn('cyberpunk', d))!
  const landing: LifeState = { ...ashore, day, part: 'second' }
  // A date ashore is shore leave, and shore leave is in a freed capital: until one's free, Life has her aboard and offers none.
  expect(offers(landing)).toEqual([])
  expect(() => begin(landing, 6)).toThrow('Shore leave')
  return systemsOf(oneSystem).then(() => {
    showing((key) => ({ story: freedA } as Record<string, unknown>)[key] as never)
    expect(offers(landing)).toEqual([6])
    showing(undefined)
    expect(begin(landing, 6, freedA).evening?.date).toBe(6)
    expect(() => begin({ ...landing, part: 'evening' }, 6, freedA)).toThrow()
  })
})

describe('docs/life.md · watches and ports reach play', () => {
  const visit = (life: LifeState, who: string, as: 'talk' | 'hand' | 'outing' | 'eat', more: Record<string, unknown> = {}) =>
    roster.apply(life, { ...handFor(life, who), as }, worldOf({ life, ...more })).state
  const bar = (life: LifeState, who: string) => life.bonds[who]!.bar

  it('lends a hand to whoever the ship has at work: on Life’s watch, at her post, or covering a swap, and never off watch', () => {
    const { life, crew } = make()
    const duty = crew.find(id => onDuty(life, id))!, free = crew.filter(id => !onDuty(life, id))
    expect(bar(visit(life, duty, 'hand'), duty) - bar(life, duty)).toBeGreaterThanOrEqual(15)
    expect(() => visit(life, free[0]!, 'hand')).toThrow('A hand is for her watch')
    // Posted, she's at her post on Duty watch whatever Life's own rotation says, and free in the mess on her day off.
    const posted: Bill = { posts: { garden: { id: free[0]!, since: life.day } } }
    expect(visit(life, free[0]!, 'hand', { ship: posted }).visited).toContain(free[0])
    const resting: Bill = { posts: { garden: { id: duty, since: life.day - 3 } } }
    expect(() => visit(life, duty, 'hand', { ship: resting })).toThrow('A hand is for her watch')
    expect(visit(life, duty, 'talk', { ship: resting }).visited).toContain(duty)
    // A swap: whoever covers stands the watch and takes the hand; whoever's relieved is free for anything else.
    const swap: Bill = { exchange: { day: life.day, cover: free[1]!, relieved: duty } }
    expect(visit(life, free[1]!, 'hand', { ship: swap }).visited).toContain(free[1])
    expect(() => visit(life, duty, 'hand', { ship: swap })).toThrow('A hand is for her watch')
    expect(visit(life, duty, 'talk', { ship: swap }).visited).toContain(duty)
  })

  it('swaps only two crew on opposite shifts, as the bill stands with its posts', () => {
    const { life, crew } = make()
    const duty = crew.filter(id => onDuty(life, id)), free = crew.filter(id => !onDuty(life, id))
    expect(exchangeAllowed(life, { day: life.day, cover: free[0]!, relieved: free[1]! })).toBe(false)
    expect(exchangeAllowed(life, { day: life.day, cover: duty[0]!, relieved: duty[1]! })).toBe(false)
    // Posted to a room, an off-rotation crew member is on duty there, so she can be relieved, and can't cover.
    const posts = { garden: { id: free[0]!, since: life.day } }
    expect(exchangeAllowed(life, { day: life.day, cover: free[1]!, relieved: free[0]! }, undefined, posts)).toBe(true)
    expect(exchangeAllowed(life, { day: life.day, cover: free[0]!, relieved: duty[0]! }, undefined, posts)).toBe(false)
    const s = ship.apply({ ...empty, posts }, { type: 'ship/exchange', exchange: { day: life.day, cover: free[1]!, relieved: free[0]! } }, worldOf({ life }))
    expect(s.state.exchange?.cover).toBe(free[1])
  })

  it('keeps a port day’s crew aboard until a capital’s freed, and lets them ashore once it is', async () => {
    const { life, ashore } = portDay()
    expect(ashore.length).toBeGreaterThan(0)
    await systemsOf(oneSystem)
    expect(shoreLeave(life, undefined)).toBe(false)
    expect(location(life, ashore[0]!, undefined, shoreLeave(life, undefined)).area).toBe(SHIP)
    expect(() => visit(life, ashore[0]!, 'outing')).toThrow('Shore leave is in a freed capital')
    expect(shoreLeave(life, freedA)).toBe(true)
    expect(location(life, ashore[0]!, undefined, shoreLeave(life, freedA)).area).toBe(PORT)
    expect(visit(life, ashore[0]!, 'outing', { story: freedA }).visitsLeft).toBe(0)
  })

  it('refuses a date while a fight, a sortie or a chapter’s scene is open', () => {
    const { life, crew } = make()
    const who = crew[0]!
    const dating: LifeState = { ...life, part: 'evening', bonds: { ...life.bonds, [who]: { ...STRANGER, tier: 'dating', steps: 6, aboard: true } } }
    const date = (more: Record<string, unknown>) => () => roster.apply(dating, { type: 'life/evening', with: [who], as: 'date' }, worldOf(more))
    expect(date({ rpg: { bag: {}, won: {}, fight: { encounter: 'x' } } })).toThrow('Not on an operation')
    expect(date({ rpg: { bag: {}, won: {}, sortie: {} } })).toThrow('Not on an operation')
    expect(date({ story: { played: [], facts: {}, run: { piece: 'x' } } })).toThrow('Not on an operation')
    expect(date({}) ).not.toThrow('Not on an operation')
  })
})
