// Planetary gathering (docs/ship.md, "Gathering"): survey a freed world, set its one extractor, let it build up in game days to its cap,
// and send a cutter for the haul; and the pace with it (ship/pace.ts), which neither starves nor floods.
import type { BattleReport, World } from '@luismlorenzana/uma-engine'
import { describe, expect, it } from 'vitest'
import { economy, EXTRACTOR, hotspotsOf, sourceOf, STORES, type Economy } from './economy'
import { LIST, pace } from './pace'

// Nacre's capital is freed, so it can be surveyed (docs/ship.md, "Gathering").
const world = () => ({ read: (id: string) => (id === 'story' ? { played: [{ scene: 'home/nacre/capital' }] } : undefined), game: 'cyberpunk' }) as unknown as World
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
  // Ninety days of a steady player with the gathering from day 30 (ship/pace.ts).
  it('neither starves nor floods', () => {
    const { days, bought, short, lowest } = pace(90, { gathering: true })
    // Never short, never in debt, everything bought, and the refits after it keep the credits working: the strongbox never fills (#386).
    expect([short, lowest >= 0, bought.length]).toEqual([0, true, LIST.length])
    for (const [i, d] of days.entries()) expect(d.credits, `day ${i + 1}`).toBeLessThan(STORES.stores.credits.cap)
    expect(Math.max(...LIST.map((b) => b.credits)) * 3).toBeLessThanOrEqual(STORES.stores.credits.cap)
  })
  it('gives the numbers the docs give', () => {
    const { days, bought, refitted, stocked } = pace(90, { gathering: true })
    expect([bought, refitted, days[59]!.credits]).toEqual([[1, 4, 14, 26, 36, 42], [49, 56, 68, 80, 88], 34])
    // The galley's last bought at port on day 31, once the first haul's home it isn't again.
    expect(stocked).toEqual([6, 10, 17, 20, 31])
  })
})
