// The pace (docs/ship.md, "The pace"): the ship's stores over so many days of a steady player, played through the real economy
// module. A chapter every other day with its road and its objective won, one in three an Operation with a sortie over it; half the
// kept parts sold; the galley stocked and the parts topped up at every port (twice a week); and everything bought as soon as the
// stores allow it. With the gathering, from day 30 two freed worlds are surveyed and given an extractor each, a haul goes out whenever
// no haul is out, and the galley is bought at port only when it's low. With the crew posted, someone's at the garden and the workshop from
// the first day (docs/ship.md, "Posting the crew"). The tests hold the docs' numbers to it, and Uma Design charts it.
import type { World } from '@luismlorenzana/uma-engine'
import { BUY, economy, type Economy, type EconomyCommand, type Hotspot } from './economy'
import type { Posts } from './watch'

/** The six things to buy, in the order a steady player buys them. */
export const LIST = [BUY.room, BUY.room, BUY.room, BUY.plating, BUY.armour, BUY.condenser] as const
/** The gathering's two worlds: crops on the one rich in crops, trade on the one rich in trade. */
export const SITES: readonly (readonly [string, Hotspot])[] = [['nacre', 'crops'], ['far-meridian', 'trade']]
export const GATHER_FROM = 30

export interface Pace {
  /** Each day's stores at its end, day 1 first. */
  days: Readonly<Record<string, number>>[]
  /** The day each thing on the list was bought, in the list's order. */
  bought: number[]
  /** Days the galley came up short. */
  short: number
  /** The fewest credits held at a day's end. */
  lowest: number
}

/** The posts a steady player keeps: the garden and the workshop, from the first day. */
export const POSTS: Posts = { garden: { id: 'cook', since: 1 }, workshop: { id: 'fitter', since: 1 } }
const won = (encounter: string) => ({ type: 'battle/done', report: { encounter, won: true } })

export function pace(days: number, { gathering = false, posted = false } = {}): Pace {
  // The gathering's two worlds are freed by the time it starts: only a freed world can be surveyed.
  const freed = { played: SITES.map(([w]) => ({ scene: `home/${w}/capital` })) }
  const world = { read: (id: string) => (posted && id === 'ship' ? { posts: POSTS } : id === 'story' ? freed : undefined), game: 'cyberpunk' } as unknown as World
  const apply = (s: Economy, c: EconomyCommand) => economy.apply(s, c, world).state as Economy
  const hear = (s: Economy, e: unknown) => economy.hear!(s, e as never, world) as Economy
  const tryApply = (s: Economy, c: EconomyCommand) => { try { return apply(s, c) } catch { return s } }
  let s = economy.start(world), short = 0, lowest = Infinity
  const out: Pace['days'] = [], bought: number[] = []
  for (let d = 1; d <= days; d += 1) {
    s = hear(s, { type: 'life/day', day: d })
    if (s.short.galley) short += 1
    if (gathering && d === GATHER_FROM) for (const [w, kind] of SITES) s = apply(apply(s, { type: 'economy/survey', world: w }), { type: 'economy/extract', world: w, kind })
    if (gathering && d >= GATHER_FROM) {
      if (!s.away.some((a) => a.run === 'haul')) s = apply(s, { type: 'stores/send', run: 'haul', who: ['pilot'] })
      s = tryApply(s, { type: 'stores/gather' })
    }
    if (d % 2 === 0) {
      const operation = d % 6 === 0
      s = hear(s, won(operation ? 'the-roofs' : 'the-sweep'))
      if (operation) s = hear(hear(s, won('picket')), won('capital-nacre'))
      else s = hear(s, won('dry-lock'))
      if (d % 4 === 0) s = hear(s, { type: 'rpg/parted', id: 'arm/shield', how: 'sell' })
    }
    if (d % 7 === 3 || d % 7 === 6) {
      if (!gathering || (s.have.galley ?? 0) < 10) s = tryApply(s, { type: 'economy/stock', amount: 99 })
      if ((s.have.parts ?? 0) < 10) s = tryApply(s, { type: 'economy/parts', amount: 10 })
    }
    while (bought.length < LIST.length && Object.entries(LIST[bought.length]!).every(([id, n]) => (s.have[id] ?? 0) >= n)) {
      s = hear(s, { type: 'ship/bought', amounts: LIST[bought.length] })
      bought.push(d)
    }
    lowest = Math.min(lowest, s.have.credits ?? 0)
    out.push({ ...s.have })
  }
  return { days: out, bought, short, lowest }
}
