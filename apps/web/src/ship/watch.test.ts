import { type StoryState, type World } from '@luismlorenzana/uma-engine'
import { datesWith, PORT, portOn, SHIP, type LifeState, calendarOf, keepCalendar, STRANGER } from '@luismlorenzana/uma-life'
import { describe, expect, it } from 'vitest'
import { roster } from '../roster'
import { empty, ship, type Ship } from './ship'
import { canSee, contact, exchangeAllowed, localDay, location, onDuty, openChannel, weekOf } from './watch'

const id = (i: number) => 'crew-' + i
function make() {
  const crew = Array.from({ length: 10 }, (_, i) => id(i))
  const cast = Object.fromEntries(crew.map(key => [key, { party: 1 }]))
  const bonds = Object.fromEntries(crew.map(key => [key, { ...STRANGER, tier: 'friend' as const, aboard: true as const }]))
  const life = { ...roster.start({ game: 'cyberpunk', random: () => () => .3 } as unknown as World), cast, bonds }
  return { crew, life }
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
  const begin = (s: LifeState, date: number) => roster.apply(s, {
    type: 'life/evening', with: [who], as: 'date', date, early: true,
  }, { game: 'cyberpunk' } as World).state
  expect(offers(first)).toEqual([duty ? 4 : 2])
  expect(() => begin(first, duty ? 2 : 4)).toThrow()
  const ashore = { ...first, at: PORT }
  expect(offers(ashore)).toEqual([])
  expect(() => begin(ashore, duty ? 4 : 2)).toThrow()
  expect(offers({ ...first, bonds: { [who]: { ...STRANGER, tier: 'dating', steps: 6 } } })).toEqual([])
  const day = Array.from({ length: 7 }, (_, i) => i + 1).find(d => portOn('cyberpunk', d))!
  const landing: LifeState = { ...ashore, day, part: 'second' }
  expect(offers(landing)).toEqual([6])
  expect(begin(landing, 6).evening?.date).toBe(6)
  expect(() => begin({ ...landing, part: 'evening' }, 6)).toThrow()
})
