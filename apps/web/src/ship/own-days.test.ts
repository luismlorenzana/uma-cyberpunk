// The Captain's own days, from the pack (docs/life.md, "The Captain's own days"): Open Channel on the pack's festival, the log dated on the
// pack's calendar, and a freed capital's Free Day kept by the rules wherever the player is, never lost to a festival.
import { partyPiece, type Library, type World } from '@luismlorenzana/uma-engine'
import { calendarOf, calendarYearLabel, dateOf, festivalOn, keepCalendar, STRANGER, type LifeState } from '@luismlorenzana/uma-life'
import { lifeWith } from '@luismlorenzana/uma-life/react'
import { afterEach, describe, expect, it } from 'vitest'
import { roster } from '../roster'
import { systemsOf } from './ship'
import { localDay, logDate, openChannel } from './watch'

const book = calendarOf('cyberpunk')
afterEach(() => { keepCalendar('cyberpunk', book) })
const dayOf = (season: number, day: number) => Array.from({ length: 120 }, (_, i) => i + 1).find((d) => { const at = dateOf('cyberpunk', d); return at.season === season && at.day === day })!

describe('Open Channel', () => {
  it('is the pack’s festival, wherever the pack puts it', () => {
    expect(openChannel(dayOf(1, 16))).toBe(true)
    keepCalendar('cyberpunk', { ...book, festivals: book.festivals.map((f) => (f.id === 'open-channel' ? { ...f, season: 2, day: 3 } : f)) })
    expect([openChannel(dayOf(1, 16)), openChannel(dayOf(2, 3))]).toEqual([false, true])
  })
  it('is read from the pack as the library opens', async () => {
    const moved = { ...book, festivals: book.festivals.map((f) => (f.id === 'open-channel' ? { ...f, season: 3, day: 9 } : f)) }
    const library = { layers: [{ pack: { game: 'cyberpunk' } }], find: async (id: string, kind: string) => (id === 'calendar/year' && kind === 'calendar' ? { data: moved } : undefined) } as unknown as Library
    await lifeWith({}).ready!(library)
    expect(openChannel(dayOf(3, 9))).toBe(true)
  })
})

describe('the ship’s log', () => {
  it('dates on the pack’s calendar, with the year as the pack labels it', () => {
    keepCalendar('cyberpunk', { ...book, years: { before: 'Charter Year', after: '', offset: 40, format: 'prefix' } })
    const day = dayOf(2, 5)
    expect(logDate(day)).toBe(`${book.seasons[2]} 5 · Charter Year 41`)
    expect(logDate(day)).toContain(calendarYearLabel('cyberpunk', day))
  })
})

describe('a freed capital’s Free Day', () => {
  const capital = { find: async (id: string, kind: string) => (kind === 'party' && id === partyPiece(1) ? { data: { number: 1, home: 'a', pair: 1 } } : kind === 'chapter' && id === 'home/a/capital' ? { data: { steps: [{ scene: 'home/a/capital/end' }] } } : undefined), place: async () => ({ name: 'Somewhere' }) } as unknown as Library
  const world = { read: () => undefined, game: 'cyberpunk' } as unknown as World
  const lifeOn = (day: number): LifeState => ({ ...roster.start({ game: 'cyberpunk', random: () => () => 0.3 } as unknown as World), cast: { a: { party: 1 } }, bonds: { a: { ...STRANGER } }, day })
  it('is kept by the rules the day its chapter ends, without the deck open', async () => {
    await systemsOf(capital)
    const day = Array.from({ length: 30 }, (_, i) => i + 2).find((d) => !festivalOn('cyberpunk', d))!
    const after = roster.hear!(lifeOn(day), { type: 'story/done', scene: 'home/a/capital/end', earned: [] } as never, world) as LifeState
    expect(after.days?.find((d) => d.id === 'a')).toMatchObject({ name: 'Somewhere', ...(({ season, day: n }) => ({ season, day: n }))(dateOf('cyberpunk', day)) })
  })
  it('freed on a festival, is kept the next day that isn’t one: never lost', async () => {
    await systemsOf(capital)
    const festive = dayOf(book.festivals[1]!.season, book.festivals[1]!.day), next = dateOf('cyberpunk', festive + 1)
    expect(festivalOn('cyberpunk', festive + 1)).toBeUndefined()
    const after = roster.hear!(lifeOn(festive), { type: 'story/done', scene: 'home/a/capital/end', earned: [] } as never, world) as LifeState
    expect(after.days?.find((d) => d.id === 'a')).toMatchObject({ season: next.season, day: next.day })
    // The festival keeps its own day.
    expect(festivalOn('cyberpunk', festive, after.days)?.id).toBe(book.festivals[1]!.id)
  })
  it('is kept once', () => {
    const once: LifeState = { ...lifeOn(5), days: [{ id: 'a', name: 'Somewhere', season: 0, day: 5, small: true }] }
    expect(localDay(once, 'a', 'Somewhere')).toBeUndefined()
  })
})

// The next port on Life's Calendar is uma-life's to draw: its Calendar takes no rows from a game (uma-platform's request, docs/life.md).
