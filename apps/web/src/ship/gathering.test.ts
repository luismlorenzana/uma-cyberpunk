// Planetary gathering (docs/ship.md, "Gathering"): survey a freed world, set its one extractor, let it build up in game days to its cap,
// and send a cutter for the haul; and the pace with it, which neither starves nor floods.
import type { BattleReport, World } from '@luismlorenzana/uma-engine'
import { describe, expect, it } from 'vitest'
import { BUY, economy, EXTRACTOR, hotspotsOf, sourceOf, STORES, type Economy } from './economy'

const world = () => ({ read: () => undefined, game: 'cyberpunk' }) as unknown as World
const apply = (s: Economy, c: Parameters<typeof economy.apply>[1]) => economy.apply(s, c, world()).state as Economy
const hear = (s: Economy, e: unknown) => economy.hear!(s, e as never, world()) as Economy
const day = (n: number) => ({ type: 'life/day', day: n })

describe('gathering', () => {
  it('surveys a freed world for three hotspots, its richest first, and sets one extractor there for parts', () => {
    expect(hotspotsOf('nacre').map((h) => h.kind)).toEqual(['crops', 'salvage', 'trade'])
    expect([hotspotsOf('nacre')[0]!.daily, hotspotsOf('nacre')[1]!.daily]).toEqual([{ galley: 2 }, { parts: 1 }])
    const s = economy.start(world())
    expect(() => apply(s, { type: 'economy/extract', world: 'nacre', kind: 'crops' })).toThrow('Survey it first')
    const set = apply(apply(s, { type: 'economy/survey', world: 'nacre' }), { type: 'economy/extract', world: 'nacre', kind: 'crops' })
    expect([set.have.parts, Object.keys(set.open)]).toEqual([(s.have.parts ?? 0) - EXTRACTOR.parts, [sourceOf('nacre', 'crops')]])
    expect(() => apply(set, { type: 'economy/extract', world: 'nacre', kind: 'trade' })).toThrow('has its extractor')
  })
  it('builds up a day at a time to its cap, and only a haul brings it home', () => {
    let s = apply(apply(economy.start(world()), { type: 'economy/survey', world: 'nacre' }), { type: 'economy/extract', world: 'nacre', kind: 'crops' })
    for (let d = 1; d <= 10; d += 1) s = hear(s, day(d))
    expect(s.open[sourceOf('nacre', 'crops')]).toEqual({ galley: 10 })
    expect(() => apply(s, { type: 'stores/gather' })).toThrow('haul')
    s = apply(s, { type: 'stores/send', run: 'haul', who: ['a'] })
    // A road's fight doesn't bring it back; an Operation's board does.
    s = hear(s, { type: 'battle/done', report: { encounter: 'the-sweep', won: false } as BattleReport })
    expect(() => apply(s, { type: 'stores/gather' })).toThrow('haul')
    s = hear(s, { type: 'battle/done', report: { encounter: 'capital-nacre', won: false } as BattleReport })
    const home = apply(s, { type: 'stores/gather' })
    expect([home.have.galley, home.open[sourceOf('nacre', 'crops')], home.away]).toEqual([Math.min(STORES.stores.galley.cap, (s.have.galley ?? 0) + 10), {}, []])
  })
})

describe('the pace with gathering (docs/ship.md, "The pace")', () => {
  // Ninety days as the pace without it, and from day 30 two freed worlds surveyed, crops on the one rich in them and trade on the other,
  // a haul sent whenever a cutter's free, and the galley bought at port only when the crops haven't covered it.
  it('neither starves nor floods', () => {
    let s = economy.start(world()), bought = 0, short = 0, lowest = Infinity, last = 0, full = 0
    const buyable = [BUY.room, BUY.room, BUY.room, BUY.plating, BUY.armour, BUY.condenser]
    for (let d = 1; d <= 90; d += 1) {
      s = hear(s, day(d))
      if (s.short.galley) short += 1
      if (d === 30) for (const [w, k] of [['nacre', 'crops'], ['far-meridian', 'trade']] as const) s = apply(apply(s, { type: 'economy/survey', world: w }), { type: 'economy/extract', world: w, kind: k })
      if (d >= 30 && !s.away.some((a) => a.run === 'haul')) s = apply(s, { type: 'stores/send', run: 'haul', who: ['pilot'] })
      try { s = apply(s, { type: 'stores/gather' }) } catch { /* nothing back yet */ }
      if (d % 2 === 0) {
        const operation = d % 6 === 0
        s = hear(s, { type: 'battle/done', report: { encounter: operation ? 'the-roofs' : 'the-sweep', won: true } })
        if (operation) { s = hear(s, { type: 'battle/done', report: { encounter: 'picket', won: true } }); s = hear(s, { type: 'battle/done', report: { encounter: 'capital-nacre', won: true } }) } else s = hear(s, { type: 'battle/done', report: { encounter: 'dry-lock', won: true } })
        if (d % 4 === 0) s = hear(s, { type: 'rpg/parted', id: 'arm/shield', how: 'sell' })
      }
      if ((d % 7 === 3 || d % 7 === 6) && (s.have.galley ?? 0) < 10) try { s = apply(s, { type: 'economy/stock', amount: 99 }) } catch { /* full */ }
      if ((d % 7 === 3 || d % 7 === 6) && (s.have.parts ?? 0) < 10) try { s = apply(s, { type: 'economy/parts', amount: 10 }) } catch { /* full */ }
      while (bought < buyable.length && Object.entries(buyable[bought]!).every(([id, n]) => (s.have[id] ?? 0) >= n)) { s = hear(s, { type: 'ship/bought', amounts: buyable[bought] }); bought += 1; last = d }
      lowest = Math.min(lowest, s.have.credits ?? 0)
      if (!full && s.have.credits === STORES.stores.credits.cap) full = d
    }
    // Never short, everything bought, and the strongbox fills only once there's nothing left on the list: the cap is what keeps it from a
    // hoard, and it never stands between the ship and something to buy.
    expect([short, bought, lowest >= 0]).toEqual([0, buyable.length, true])
    expect(full).toBeGreaterThan(last)
    expect(Math.max(...buyable.map((b) => b.credits)) * 3).toBeLessThanOrEqual(STORES.stores.credits.cap)
  })
})
