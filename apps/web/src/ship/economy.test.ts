// The ship's stores (docs/ship.md, "The ship's stores"): what fights pay and wear, the galley's upkeep, what the ship buys, and the pace
// over two months of play, which neither starves nor floods.
import type { BattleReport, World } from '@luismlorenzana/uma-engine'
import { describe, expect, it } from 'vitest'
import { aboard, BUY, economy, LEDGER_NEEDS, ledgerOf, PAY, payOf, PRICE, STORES, WEAR, type Economy } from './economy'
import { LIST, pace } from './pace'
import { empty, ship } from './ship'

const world = (more: Record<string, unknown> = {}) => ({ read: (id: string) => more[id] }) as unknown as World
const start = () => economy.start(world())
const hear = (s: Economy, event: unknown) => economy.hear!(s, event as never, world()) as Economy
const won = (encounter: string, ok = true) => ({ type: 'battle/done', report: { encounter, won: ok } as BattleReport })
const day = (n: number) => ({ type: 'life/day', day: n })

describe('the ship’s stores', () => {
  it('start with credits, parts and the galley’s stores, and pay a won fight by how big it was', () => {
    expect(start().have).toEqual({ credits: 60, parts: 8, galley: 14 })
    // A patrol pays as a sortie (docs/bridge.md, "Patrols").
    expect(payOf({ encounter: 'patrol-3', won: true })).toEqual(PAY.sortie)
    expect([payOf({ encounter: 'the-sweep', won: true }), payOf({ encounter: 'dry-lock', won: true }), payOf({ encounter: 'capital-nacre', won: true }), payOf({ encounter: 'capital-nacre', won: false })]).toEqual([PAY.short, PAY.standard, PAY.operation, {}])
    // An Operation's board also wears the ship 3 parts, mended at once (docs/ship.md, "Wear").
    expect(hear(start(), won('capital-nacre')).have).toMatchObject({ credits: 60 + PAY.operation.credits, parts: 8 + PAY.operation.parts - 3 })
  })
  it('wear the ship 2 parts a sortie, and keep what the parts can’t pay as wear, mended at the day’s end when they can', () => {
    expect(hear(start(), won('picket')).have.parts).toBe(8 + PAY.sortie.parts - WEAR)
    const bare = { ...start(), have: { ...start().have, parts: 0 } }, worn = hear(bare, won('picket', false))
    expect([worn.have.parts, worn.worn]).toEqual([0, WEAR])
    const mended = hear({ ...worn, have: { ...worn.have, parts: 5 } }, day(2))
    expect([mended.have.parts, mended.worn]).toEqual([3, undefined])
  })
  it('eat two of the galley’s stores a day, or one on half rations, and stock it at port for credits, as far as it holds', () => {
    expect(hear(start(), day(2)).have.galley).toBe(12)
    expect(hear({ ...start(), order: 'lean' }, day(2)).have.galley).toBe(13)
    const stocked = economy.apply(start(), { type: 'economy/stock', amount: 99 }, world()).state as Economy
    expect(stocked.have).toMatchObject({ galley: STORES.stores.galley.cap, credits: 60 - (STORES.stores.galley.cap - 14) * PRICE.galley })
    expect(() => economy.apply({ ...start(), have: { ...start().have, credits: 0 } }, { type: 'economy/stock', amount: 2 }, world())).toThrow('credits')
  })
  it('sell a kept part at port or break it down for parts', () => {
    expect(hear(start(), { type: 'rpg/parted', id: 'arm/shield', how: 'sell' }).have.credits).toBe(60 + PRICE.sell)
    expect(hear(start(), { type: 'rpg/parted', id: 'arm/shield', how: 'scrap' }).have.parts).toBe(8 + PRICE.scrap)
  })
  it('pay for a room fitted and the bridge’s fits, and refuse what the stores can’t pay', () => {
    const story = { played: [{ scene: 'pair/1/boarding/scene' }] }
    const fit = ship.apply(empty, { type: 'ship/fit', room: 'gym' }, world({ story, stores: start() }))
    expect(fit.events).toEqual([{ type: 'ship/bought', amounts: BUY.room }])
    expect(hear(start(), fit.events![0]).have.credits).toBe(60 - BUY.room.credits)
    expect(() => ship.apply(empty, { type: 'ship/upgrade', fit: 'condenser' }, world({ stores: start() }))).toThrow('enough')
    const rich = { ...start(), have: { credits: 200, parts: 30, galley: 14 } }
    expect(ship.apply(empty, { type: 'ship/upgrade', fit: 'armour' }, world({ stores: rich })).state.fits).toEqual(['armour'])
  })
  it('send to a sortie what the ship brings: its fits, its wear, and half rations when the galley’s short or on them', () => {
    expect(aboard(['armour'], start())).toEqual(['armour'])
    expect(aboard([], { ...start(), worn: 6, short: { galley: 1 } })).toEqual(['worn', 'worn', 'worn', 'worn', 'lean'])
    expect(aboard([], { ...start(), order: 'lean' })).toEqual(['lean'])
  })
})

describe('the ledger before a capital (docs/ship.md, "The ledger")', () => {
  it('shows what’s kept up and what’s missing: parts for both mendings, two days of the galley, no wear', () => {
    expect(LEDGER_NEEDS).toEqual({ parts: WEAR + 3, galley: 4 })
    expect(ledgerOf(start())).toEqual({ ok: true, rows: [{ store: 'parts', have: 8, need: 5, ok: true }, { store: 'galley', have: 14, need: 4, ok: true }, { store: 'wear', have: 0, need: 0, ok: true }] })
    const short = ledgerOf({ ...start(), have: { credits: 0, parts: 3, galley: 2 }, worn: 2 })
    expect([short.ok, short.rows.map((r) => r.ok)]).toEqual([false, [false, false, false]])
  })
})

describe('the pace (docs/ship.md, "The pace")', () => {
  // Sixty days of a steady player without the gathering (ship/pace.ts).
  it('neither starves nor floods', () => {
    const { days, bought, short, lowest } = pace(60)
    // Never short of food, never in debt; all but the last fit bought within the two months, so there's always something to work towards.
    expect([short, lowest >= 0, bought.length]).toEqual([0, true, LIST.length - 1])
    // And without the gathering the strongbox is never near full.
    expect(days.at(-1)!.credits).toBeLessThan(STORES.stores.credits.cap / 2)
  })
  it('gives the numbers the docs give', () => {
    const p = pace(90)
    expect([p.bought, p.days[59]!.credits, p.days[89]!.credits]).toEqual([[1, 12, 24, 36, 50, 68], 54, 98])
  })
})
