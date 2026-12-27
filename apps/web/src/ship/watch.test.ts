import { type StoryState, type World } from '@luismlorenzana/uma-engine'
import { calendarOf, keepCalendar, STRANGER } from '@luismlorenzana/uma-life'
import { describe, expect, it } from 'vitest'
import { roster } from '../roster'
import { empty, ship, type Ship } from './ship'
import { canSee, contact, exchangeAllowed, localDay, location, onDuty, weekOf } from './watch'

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
    expect(location(life, cover, trade).doing).toBe('work')
    expect(location(life, relieved, trade).doing).toBe('free')
    const visit = (who: string) => roster.apply(life, { type: 'life/visit', with: [who], as: 'talk' }, world(save)).state
    expect(() => visit(cover)).toThrow()
    expect(visit(relieved).visitsLeft).toBe(life.visitsLeft - 1)
    expect(canSee({ ...life, part: 'second' }, cover, trade)).toBe(true)
    for (const who of crew) expect(onDuty(life, who, day + 1, trade)).toBe(onDuty(life, who, day + 1))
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
