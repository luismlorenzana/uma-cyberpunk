// What's heard in a fight: her own words when the pack has them, silence when it doesn't, and the written lines only when there's no pack.
import { playTurn, prepare, wayOut, type Fight, type Played } from '@cyber/rules/battle'
import { describe, expect, it } from 'vitest'
import { castOf } from './cast'
import { castFor, partyFor } from './going'
import { callsFor, Channel, NO_VOICE, voiceOf, type Voice } from './radio'
import { STAGINGS } from './staging'

const LIFT = STAGINGS['last-lift']!, HERS = new Set(['her'])
/** Somebody with a line for everything, named after what it's for. */
const chatty: Voice = (seat, name) => `${seat}: ${name}`
const whole = (from: Fight): Played[][] => { const all: Played[][] = []; let f = from; while (!f.state.over) { const next = playTurn(f, wayOut(f.state).turn); all.push(next.played); f = next.fight } return all }

describe('the channel', () => {
  it('says her own line for a lesson, once, whoever the written one was for', () => {
    const c = new Channel(LIFT, chatty)
    expect(c.say(['turned'])).toEqual({ who: 'her', says: 'her: first-2' })
    expect(c.say(['turned'])).toBeNull()
  })
  it('stays quiet when her story has nothing for it, and only the invented fight fills in', () => {
    expect(new Channel(LIFT, NO_VOICE).say(['start', 'turned'])).toBeNull()
    expect(new Channel(LIFT, NO_VOICE, { invented: true }).say(['start'])).toEqual({ who: 'her', says: LIFT.lines.start!.says })
  })
  it('explains nothing to somebody who’s been taught already', () => { expect(new Channel(LIFT, chatty, { plain: true, invented: true }).say(['turned'])).toBeNull() })
  it('has the last word from her lesson, else from her win, else none', () => {
    expect(new Channel(LIFT, chatty).last()!.says).toBe('her: first-6')
    expect(new Channel(LIFT, (_, name) => (name === 'win' ? 'Lunch, anyone.' : undefined)).last()!.says).toBe('Lunch, anyone.')
    expect(new Channel(LIFT, NO_VOICE).last()).toBeNull()
  })
  it('calls what happened to her before what she did, and doesn’t go on about every hit', () => {
    const c = new Channel(LIFT, chatty), f = prepare('last-lift', 1, {}, undefined, undefined, { opening: 'original' }), said = whole(f).map((played) => c.call(f.state.mission, played, HERS)?.says)
    expect(said.filter(Boolean).length).toBeGreaterThan(1)
    // Each of the ones there's one of is heard once.
    for (const once of ['break', 'kneel']) expect(said.filter((x) => x === `her: ${once}`).length).toBeLessThanOrEqual(1)
  })
  it('puts a lost part and a fall ahead of a hit of her own', () => {
    let f = prepare('dry-lock', 7)
    const five = new Set(['her', 'blade', 'gun', 'net', 'med']), kinds = new Set<string>()
    while (!f.state.over) {
      const u = f.state.units.find((x) => x.id === f.state.acting)!, next = playTurn(f, { unit: u.id, to: [u.x, u.z] })
      const all = callsFor(f.state.mission, next.played, five), rank = ['out', 'part-lost', 'cover', 'together', 'kneel', 'break', 'hit']
      expect(all.map((x) => rank.indexOf(x.call))).toEqual([...all.map((x) => rank.indexOf(x.call))].sort((a, b) => a - b))
      for (const x of all) { kinds.add(x.call); expect(five.has(x.who)).toBe(true) }
      f = next.fight
    }
    expect([...kinds]).toEqual(expect.arrayContaining(['part-lost']))
  })
  it('takes her lines of a kind in turn', () => {
    const c = new Channel(LIFT, (_, name) => (name === 'hit/3' ? undefined : name))
    expect([1, 2, 3, 4].map(() => c.next('her', 'hit'))).toEqual(['hit/1', 'hit/2', 'hit/1', 'hit/2'])
  })
  it('reads them by the names the story uses, with the player’s words filled in', async () => {
    const asked: string[] = [], library = { find: async (id: string) => { asked.push(id); return id.endsWith('/battle/hit/2') ? { data: { say: 'her', line: 'Paint it blue, {title}.' } } : undefined } } as never
    const voice = await voiceOf(library, { her: 'actor-1' }, (line) => line.replace('{title}', 'Captain'))
    expect([voice('her', 'hit/2'), voice('her', 'hit/1')]).toEqual(['Paint it blue, Captain.', undefined])
    expect(asked).toEqual(expect.arrayContaining(['first-1', 'first-6', 'break', 'kneel', 'cover', 'win', 'hit/3', 'part-lost/2', 'out/2', 'together/2'].map((n) => `heroine/actor-1/battle/${n}`)))
  })
  it('skips a line of hers over eight words, so the next of that kind plays (definition §5)', async () => {
    const lines: Record<string, string> = { 'hit/1': 'One two three four five six seven eight nine.', 'hit/2': 'Eight words at most, {title}, and no more.' }
    const library = { find: async (id: string) => { const name = id.split('/battle/')[1]!; return lines[name] ? { data: { say: 'her', line: lines[name] } } : undefined } } as never
    const voice = await voiceOf(library, { her: 'actor-1' }, (line) => line.replace('{title}', 'Captain'))
    expect([voice('her', 'hit/1'), voice('her', 'hit/2')]).toEqual([undefined, 'Eight words at most, Captain, and no more.'])
    const c = new Channel(LIFT, voice)
    expect([c.next('her', 'hit'), c.next('her', 'hit')]).toEqual(['Eight words at most, Captain, and no more.', 'Eight words at most, Captain, and no more.'])
  })
})

describe('who’s going', () => {
  const people: Record<string, { name: string; short?: string; colour?: string; party?: number }> = { dock: { name: 'Somebody from the dock', short: 'Dock' }, 'actor-1': { name: 'Somebody Long', short: 'Some', colour: '#336699', party: 1 }, 'actor-2': { name: 'Another', party: 1 }, 'actor-3': { name: 'A third', party: 1 } }
  const person = (id: string) => people[id], library = { find: async () => ({ data: { number: 1, members: ['actor-2', 'actor-1', 'actor-3'] } }) } as never
  it('is her alone in her first fight, and her first among her own after that', async () => {
    expect(await partyFor(library, 'last-lift', 'actor-1', person)).toEqual(['actor-1'])
    expect(await partyFor(library, 'shift-change', 'actor-1', person)).toEqual(['actor-1', 'actor-2', 'actor-3'])
    expect(await partyFor(library, 'dry-lock', 'actor-1', person)).toBeNull()
  })
  it('is called what the story calls her, in her own colours, and whoever helps has a name once there is one', async () => {
    const nothing = { find: async () => undefined } as never, fight = { encounter: 'last-lift', who: { her: 'actor-1' } }, cast = await castFor(nothing, fight, person, NO_VOICE)
    expect(cast('her')).toMatchObject({ name: 'Some', heroine: 'actor-1', cloth: { suit: '#336699', kin: true } })
    expect([cast('hand').name, cast('soldier').name, cast('machine').name]).toEqual(['Crane hand', 'Soldier', 'Machine'])
    // Until her story says who takes the second rig.
    const told = { find: async (id: string) => (id === 'heroine/actor-1/battle/first-with' ? { data: { say: 'dock', line: 'Which one’s mine?' } } : undefined) } as never
    const named = await castFor(told, fight, person, (_, name) => (name === 'sign' ? 'Long way down' : undefined))
    expect([named('hand').name, named('her').sign]).toEqual(['Dock', 'Long way down'])
  })
  it('knows a foe by her rank before what she’s carrying', () => {
    const m = prepare('dry-lock', 1).state.mission, cast = castOf(m, STAGINGS['dry-lock']!.names)
    expect([cast('lieutenant').name, cast('front-3').name, cast('high').name, cast('boat-2').name, cast('gate').name]).toEqual(['Lieutenant', 'Blade guard', 'Lookout', 'Boarder', 'The gate'])
  })
})
