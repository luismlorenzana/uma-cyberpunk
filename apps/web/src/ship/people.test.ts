// The people aboard (docs/ship.md, "The cutters"; docs/life.md, "The Crew Book"): two cutters, one of the crew in each, back after three
// days or a fight and never failing, nobody visitable while she's out; and the ties between the crew, with what each does.
import { NEW_CREW, pairKey } from '@cyber/rules/battle'
import { STRANGER, type LifeState } from '@luismlorenzana/uma-life'
import type { World } from '@luismlorenzana/uma-engine'
import { expect, it } from 'vitest'
import { roster } from '../roster'
import { awayOf, CUTTERS, economy, STORES, type Economy } from './economy'
import { RANK_DOES, tiesOf } from './ties'

const world = (more: Record<string, unknown> = {}) => ({ read: (id: string) => more[id], game: 'cyberpunk', random: () => () => 0.3 }) as unknown as World
const send = (s: Economy, who: string) => economy.apply(s, { type: 'stores/send', run: 'cutter', who: [who] }, world()).state as Economy

it('sends a cutter with one of the crew, two at most, and brings them home after three days or a fight', () => {
  let s = send(economy.start(world()), 'a')
  expect(awayOf(s)).toEqual(['a'])
  expect(() => economy.apply(s, { type: 'stores/send', run: 'cutter', who: ['b', 'c'] }, world())).toThrow('One of the crew')
  s = send(s, 'b')
  expect(() => send(s, 'c')).toThrow('Both cutters')
  expect(CUTTERS).toBe(2)
  // A fight brings both back; gathering brings what they found, and frees the cutters.
  s = economy.hear!(s, { type: 'battle/done', report: { encounter: 'the-sweep', won: false } } as never, world()) as Economy
  const home = economy.apply(s, { type: 'stores/gather' }, world()).state as Economy
  expect([awayOf(home), (home.have.parts ?? 0) - (s.have.parts ?? 0)]).toEqual([[], 2 * STORES.runs.cutter.brings.parts])
})
it('keeps her out of reach while she’s out on a cutter', () => {
  const life = { ...roster.start(world()), cast: { a: { party: 1 } }, bonds: { a: { ...STRANGER, tier: 'friend' as const, aboard: true as const } }, part: 'second' } as unknown as LifeState
  const out = send(economy.start(world()), 'a')
  expect(() => roster.apply(life, { type: 'life/visit', with: ['a'], as: 'talk' }, world({ stores: out, ship: { rooms: [], ready: false } }))).toThrow('cutter')
})
it('records the ties between the crew, by missions together, and what each rank does in a fight', () => {
  const book = { ...NEW_CREW, together: { [pairKey('a', 'b')]: 12, [pairKey('a', 'c')]: 2, [pairKey('b', 'c')]: 1 } }
  expect(tiesOf(book, ['a', 'b', 'c'])).toEqual([{ a: 'a', b: 'b', missions: 12, rank: 3 }, { a: 'a', b: 'c', missions: 2, rank: 1 }])
  expect(Object.keys(RANK_DOES)).toEqual(['1', '2', '3'])
})
