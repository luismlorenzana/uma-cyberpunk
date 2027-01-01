// Life places the crew where the ship has them (docs/life.md, "Watches and ports"; uma-platform#513): Life's Visit, its visit rule,
// who's where and the dates it offers all follow the posts, today's swap and shore leave, through the keeper `whereabouts.ts` registers.
import { partyPiece, type Library, type StoryState, type World } from '@luismlorenzana/uma-engine'
import { datesWith, keepPlaces, placeOf, PORT, portOn, SHIP, STRANGER, whoIsAt, type LifeState } from '@luismlorenzana/uma-life'
import { afterEach, describe, expect, it } from 'vitest'
import { roster } from '../roster'
import { systemsOf } from './ship'
import { location, onDuty, type Bill } from './watch'
import { keepWhereabouts, showing } from './whereabouts'

const id = (i: number) => 'crew-' + i
function make() {
  const crew = Array.from({ length: 10 }, (_, i) => id(i))
  const cast = Object.fromEntries(crew.map(key => [key, { party: 1 }]))
  const bonds = Object.fromEntries(crew.map(key => [key, { ...STRANGER, tier: 'friend' as const, aboard: true as const }]))
  const life: LifeState = { ...roster.start({ game: 'cyberpunk', random: () => () => .3 } as unknown as World), cast, bonds }
  return { crew, life }
}
const oneSystem = { find: async (id: string, kind: string) => kind === 'party' && id === partyPiece(1) ? { data: { number: 1, home: 'a', pair: 1 } } : undefined,
  place: async () => ({ name: 'A' }) } as unknown as Library
const freedA = { played: [{ scene: 'home/a/capital' }], facts: {} } as unknown as StoryState
const modules = (more: Record<string, unknown>) => <T,>(key: string) => more[key] as T | undefined
const worldOf = (more: Record<string, unknown>) => ({ read: modules(more), game: 'cyberpunk' }) as unknown as World
/** The first port day's second watch on which Life puts some of the crew ashore and leaves some aboard, and who's which. */
function portDay() {
  const { life, crew } = make()
  for (let day = 2; ; day += 1) {
    if (!portOn('cyberpunk', day)) continue
    const at: LifeState = { ...life, day, part: 'second' }
    const ashore = crew.filter(id => location(at, id, undefined, true).area === PORT), aboard = crew.filter(id => !ashore.includes(id))
    if (ashore.length && aboard.length) return { life: at, ashore, aboard }
  }
}
const where = (life: LifeState, who: string) => { const { area, spot, doing } = placeOf(life, 'cyberpunk', who); return { area, spot, doing } }

afterEach(() => { showing(undefined); keepWhereabouts() })

describe('Life places the crew where the ship has them', () => {
  it('shows Life’s Visit her at her post, free in the mess on her day off, and the swap’s two where the swap puts them', () => {
    const { life, crew } = make()
    const duty = crew.filter(id => onDuty(life, id)), free = crew.filter(id => !onDuty(life, id))
    const bill: Bill = {
      posts: { garden: { id: free[0]!, since: life.day }, workshop: { id: duty[0]!, since: life.day - 3 } },
      exchange: { day: life.day, cover: free[1]!, relieved: duty[1]! },
    }
    showing(modules({ ship: bill }))
    // Posted, she's at work in the garden, so the Visit offers a hand; on her day off she's free at the mess's table, for a meal.
    expect(where(life, free[0]!)).toEqual({ area: SHIP, spot: 'garden', doing: 'work' })
    expect(where(life, duty[0]!)).toEqual({ area: SHIP, spot: 'mess', doing: 'free' })
    expect(where(life, free[1]!)).toEqual({ area: SHIP, spot: 'bridge', doing: 'work' })
    expect(where(life, duty[1]!)).toEqual({ area: SHIP, spot: 'mess', doing: 'free' })
    expect(whoIsAt(life, 'cyberpunk', SHIP).filter(s => s.spot === 'mess').map(s => s.heroine)).toEqual(expect.arrayContaining([duty[0], duty[1]]))
    // Whoever the bill doesn't touch is where Life's own rotation has her, and with no keeper Life has everyone there.
    const rest = crew.find(id => ![free[0], free[1], duty[0], duty[1]].includes(id))!, own = where(life, rest)
    keepPlaces('cyberpunk')
    expect(where(life, rest)).toEqual(own)
    expect(where(life, free[0]!).doing).toBe('free')
  })

  it('keeps a port day’s crew aboard for Life’s visits until a capital’s freed, by the command’s own world, whatever the screen has', async () => {
    const { life, ashore } = portDay(), who = ashore[0]!
    await systemsOf(oneSystem)
    const talk = (more: Record<string, unknown>) => roster.apply(life, { type: 'life/visit', with: [who], as: 'talk' }, worldOf(more)).state
    expect(where(life, who).area).toBe(SHIP)
    // A visit ends where she is. The screen showing a freed capital doesn't reach inside a command, so a replay places her the same.
    showing(modules({ story: freedA }))
    expect(where(life, who).area).toBe(PORT)
    expect(talk({}).at).toBe(SHIP)
    showing(undefined)
    expect(talk({ story: freedA }).at).toBe(PORT)
  })

  it('offers a date ashore only on shore leave, and only to crew Life has put ashore', async () => {
    const { life, ashore, aboard } = portDay()
    const dating = [ashore[0]!, aboard[0]!]
    const landing: LifeState = {
      ...life, at: PORT,
      bonds: { ...life.bonds, ...Object.fromEntries(dating.map(who => [who, { ...STRANGER, tier: 'dating' as const, steps: 6, aboard: true as const }])) },
      cast: { ...life.cast, ...Object.fromEntries(dating.map(who => [who, { party: 1, dates: [{ n: 6, kind: 'night-out', anyDay: true, availability: { venue: 'port' as const } }] }])) },
    }
    const offers = (who: string) => datesWith(landing, 'cyberpunk', who).map(d => d.n)
    const begin = (who: string, story?: StoryState) => roster.apply(landing, { type: 'life/evening', with: [who], as: 'date', date: 6, early: true }, worldOf({ story })).state
    expect(offers(ashore[0]!)).toEqual([])
    expect(() => begin(ashore[0]!)).toThrow('Shore leave')
    await systemsOf(oneSystem)
    showing(modules({ story: freedA }))
    expect(offers(ashore[0]!)).toEqual([6])
    expect(offers(aboard[0]!)).toEqual([])
    expect(begin(ashore[0]!, freedA).evening?.date).toBe(6)
    expect(() => begin(aboard[0]!, freedA)).toThrow('She hasn’t got that evening in mind')
  })
})
