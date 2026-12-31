// The pace of Morale aboard (docs/life.md, "Morale aboard"): what a chapter's fights cost the five, and what crew life gives back, with
// the numbers this game passes Life. Each figure here is one the page gives.
import { boardFor, MISSIONS } from '@cyber/rules/battle'
import { partyPiece, type Library, type StoryState, type World } from '@luismlorenzana/uma-engine'
import { bondOf, DEFAULT_TUNING, portOn, STRANGER, TUNINGS, type LifeState } from '@luismlorenzana/uma-life'
import { roster } from './roster'
import { beforeAll, describe, expect, it } from 'vitest'
import { MORALE } from './morale'

beforeAll(async () => { await import('./roster') })
const bar = () => TUNINGS.cyberpunk.bar
/** What one Heroine spends on a chapter she fights both of: its road and its objective (§11: 10, 15 or 25 a mission). */
const chapter = (at: string) => [boardFor(`${at}/road`), boardFor(`${at}/objective`)].reduce((n, id) => n + (MISSIONS[[id].flat()[0] as string]!.bar ?? 0), 0)

const FIVE = ['a', 'b', 'c', 'd', 'e']
/** A busy watch day and a port day, played by the five through Life's own rules (docs/life.md, "The pace"): Life lets her be seen once by
 * day, the crew go ashore only on a port day's second watch, and a going ashore takes both of a watch's visits. */
async function played(): Promise<{ busy: number; port: number }> {
  const { systemsOf } = await import('./ship/ship'), { location } = await import('./ship/watch')
  const cast = Object.fromEntries(FIVE.map((id) => [id, { party: 1 }])), bonds = Object.fromEntries(FIVE.map((id) => [id, { ...STRANGER, tier: 'friend' as const, aboard: true as const }]))
  const fresh = (day: number, part: LifeState['part']): LifeState => ({ ...roster.start({ game: 'cyberpunk', random: () => () => 0.3 } as unknown as World), cast, bonds, day, part })
  const total = (s: LifeState) => FIVE.reduce((n, id) => n + bondOf(s, id).bar, 0)
  const tries = (s: LifeState, world: World, c: unknown) => { try { return roster.apply(s, c as never, world).state } catch { return s } }
  // The busy day: two of them posted, so a hand finds each at her post; a meal with the other three; nobody left for a word at the hatch;
  // supper with four.
  const plain = Array.from({ length: 14 }, (_, i) => i + 2).find((d) => !portOn('cyberpunk', d))!
  const posts = { garden: { id: 'a', since: plain }, workshop: { id: 'b', since: plain } }, aboard = { read: (k: string) => (k === 'ship' ? { rooms: ['garden'], posts } : undefined), game: 'cyberpunk' } as unknown as World
  let s = fresh(plain, 'first')
  for (const c of [{ type: 'life/visit', with: ['a'], as: 'hand' }, { type: 'life/visit', with: ['b'], as: 'hand' }, { type: 'life/turn' }, { type: 'life/visit', with: ['c', 'd', 'e'], as: 'eat' }]) s = roster.apply(s, c as never, aboard).state
  expect(() => roster.apply(s, { type: 'life/visit', with: ['a'], as: 'talk' }, aboard)).toThrow('seen her already')
  s = roster.apply(roster.apply(s, { type: 'life/turn' }, aboard).state, { type: 'life/evening', as: 'supper', with: ['a', 'b', 'c', 'd'] }, aboard).state
  const busy = total(s)
  // The port day: shore leave in a freed capital, one going ashore (it takes the watch), then an evening out.
  const oneSystem = { find: async (id: string, kind: string) => (kind === 'party' && id === partyPiece(1) ? { data: { number: 1, home: 'a', pair: 1 } } : undefined), place: async () => ({ name: 'A' }) } as unknown as Library
  await systemsOf(oneSystem)
  const freed = { played: [{ scene: 'home/a/capital' }] } as unknown as StoryState, ashore = { read: (k: string) => (k === 'story' ? freed : undefined), game: 'cyberpunk' } as unknown as World
  const day = Array.from({ length: 14 }, (_, i) => i + 2).find((d) => portOn('cyberpunk', d))!
  let p = fresh(day, 'second')
  const there = FIVE.filter((id) => location(p, id, undefined, true).area === 'port')
  expect(there.length).toBeGreaterThanOrEqual(2)
  p = roster.apply(p, { type: 'life/visit', with: [there[0]!], as: 'outing' }, ashore).state
  expect(tries(p, ashore, { type: 'life/visit', with: [there[1]!], as: 'outing' })).toBe(p)
  p = roster.apply(roster.apply(p, { type: 'life/turn' }, ashore).state, { type: 'life/evening', as: 'out', with: [there[1]!] }, ashore).state
  return { busy, port: total(p) }
}

describe('Morale aboard', () => {
  it('is this game’s own, passed to Life once the game starts, and nobody else’s changes', () => {
    expect(bar()).toMatchObject(MORALE.bar)
    expect(bar().out).toBe(DEFAULT_TUNING.bar.out)
    expect([TUNINGS.farm.bar.talk, TUNINGS.quest.bar.eat]).toEqual([DEFAULT_TUNING.bar.talk, DEFAULT_TUNING.bar.eat])
  })
  it('costs a first-act chapter 25 each, an Operation 35, and none of them empties a full bar', () => {
    expect([chapter('party/1/strike'), chapter('party/1/freed')]).toEqual([25, 25])
    expect([chapter('home/nacre/capital'), chapter('home/nacre/node')]).toEqual([35, 35])
    // The finales, and a pair's: its road and first linked board for the first five, the second board alone for the second five.
    expect([chapter('story/finale-1'), chapter('story/finale-2'), chapter('pair/1/crossing'), chapter('pair/1/expedition')]).toEqual([35, 35, 35, 35])
    expect([boardFor('pair/1/crossing/objective'), boardFor('pair/1/expedition/objective')].map((b) => MISSIONS[(b as readonly string[])[1]!]!.bar)).toEqual([25, 25])
  })
  it('gives back what a day can hold, played through Life’s own rules: a busy day 120, a port day 55, together an Operation’s chapter', async () => {
    const { busy, port } = await played()
    expect([busy, port]).toEqual([120, 55])
    // A first-act chapter takes a busy day and a little of the next; with a port day, exactly an Operation's chapter.
    expect(busy).toBeLessThan(5 * chapter('party/1/strike'))
    expect(busy + port).toBe(5 * chapter('home/nacre/capital'))
  })
  it('gives 25 for a festival with her, and 10 for “Not tonight”', async () => {
    expect([bar().festival, bar().birthday, bar().out]).toEqual([25, 25, 25])
    const her = 'one', world = { game: 'cyberpunk', random: () => () => 0.32, read: () => undefined } as unknown as World
    const state: LifeState = { ...roster.start(world), part: 'evening', cast: { [her]: { dates: [{ n: 1, kind: 'quiet', anyDay: true }] } }, bonds: { [her]: { ...STRANGER, tier: 'dating', steps: 6, aboard: true } } }
    const go = (s: LifeState, c: unknown) => roster.apply(s, c as never, world).state
    const invited = go(go(go(state, { type: 'life/evening', as: 'date', with: [her], date: 1 }), { type: 'life/played' }), { type: 'life/played' })
    expect(bondOf(go(invited, { type: 'life/answer', answer: 'not-tonight' }), her).bar - bondOf(invited, her).bar).toBe(10)
  })
  it('tops her up a little for a talk, a meal or supper, less than anywhere else, and more ashore', () => {
    for (const k of ['talk', 'eat', 'supper'] as const) expect(bar()[k]).toBeLessThan(DEFAULT_TUNING.bar[k])
    expect(bar().outing).toBeGreaterThan(DEFAULT_TUNING.bar.outing)
  })
})
