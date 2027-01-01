// Contracts (docs/rpg/definition.md §3 and §5): short boards you can repeat, a new twist each time, built of oil, water and live wires,
// with the Mutes on their beat, a lift and an airlock's vacuum each standing on one. Each twist by the six rules (§6).
import { describe, expect, it } from 'vitest'
import { viewBond, type World } from '@luismlorenzana/uma-engine'
import { at, careful, CONTRACTS, foeTurn, MISSIONS, play, prepare, replay, result, rpg, rushes, same, sideOf, step, unitOf, waits, type Crew, type Fight, type Player, type RpgState, type Terms } from './index'

/** The second act's crew: job ranks of two (definition section 10). */
const SECOND: Crew = Object.fromEntries(['her', 'blade', 'gun', 'net', 'med'].map((id) => [id, { level: 8, ranks: { bulwark: 2, thruster: 2, launcher: 2, deck: 2, med: 2 } }]))
async function fight(id: string, player: Player, seed: number, terms?: Terms): Promise<Fight> {
  let f = prepare(id, seed, {}, undefined, SECOND, terms)
  while (!f.state.over && f.turns.length < 90) {
    f = step(f, player(f.state))
    if (f.turns.length % 5 === 0) await new Promise((r) => setImmediate(r))
  }
  return f
}
const EACH = CONTRACTS.flatMap((m) => m.variations!.map((_, variation) => [`${m.id}, twist ${variation + 1}`, m.id, variation] as const))

describe.each(EACH)('%s, by the six rules', (_, id, variation) => {
  const terms = { variation }, m = prepare(id, 1, {}, undefined, SECOND, terms).state.mission
  it.each([['waits', waits], ['only runs at them', rushes]] as const)('1 and 2. is lost by somebody who only %s', async (__, player) => {
    for (const seed of [1, 7]) expect((await fight(id, player, seed, terms)).state.over).toMatchObject({ won: false })
  }, 120_000)
  it('3. a quarter of the board is off the ground, on two levels or more', () => {
    const levels = [...m.heights.join('')].map(Number)
    expect(levels.filter(Boolean).length / levels.length).toBeGreaterThanOrEqual(0.25)
    expect(Math.max(...levels)).toBeGreaterThanOrEqual(2)
  })
  it('4, 5 and 6. there’s something on the board to use, more of them by round three, and something worth fetching', () => {
    expect(m.cover.some((c) => c.holds) && (m.switches?.length ?? 0) > 0).toBe(true)
    expect(m.units.filter((u) => u.arrives && u.first < 300).length).toBeGreaterThanOrEqual(2)
    expect(m.prizes).toHaveLength(1)
  })
  it('can be won, plays back the same, and is short', async () => {
    let seed = 0, f = await fight(id, careful(0.85, 0), 0, terms)
    while (!f.state.over?.won && seed < 11) { seed += 1; f = await fight(id, careful(0.85, seed), seed, terms) }
    expect(f.state.over).toEqual({ won: true })
    expect(replay(id, seed, f.turns, {}, undefined, SECOND, terms).state).toEqual(f.state)
    expect(result(f, { her: 'h1' })!.barSpent).toEqual({ h1: MISSIONS[id]!.bar })
    expect(f.state.time).toBeLessThanOrEqual(500)
  }, 60_000)
  it('is fair: random taps hardly ever win, and the careful player wins 8 to 14 of 16', async () => {
    let random = 0, good = 0
    for (let i = 0; i < 6; i += 1) if ((await fight(id, careful(0, i), i, terms)).state.over?.won) random += 1
    for (let i = 0; i < 16; i += 1) if ((await fight(id, careful(0.85, i), i, terms)).state.over?.won) good += 1
    expect(random / 6).toBeLessThan(0.17)
    // Definition §6: between a half and nine in ten. The page gives each twist's count (docs/operations.md, "Contracts").
    expect(good).toBeGreaterThanOrEqual(8)
    expect(good).toBeLessThanOrEqual(14)
  }, 180_000)
})

describe('what the rules have that only a contract stands on', () => {
  const run = (id: string, n: number) => { let s = prepare(id, 3, {}, undefined, SECOND).state; for (let i = 0; i < n && !s.over; i += 1) s = play(s, sideOf(s, s.acting!) === 'crew' ? waits(s) : foeTurn(s)).state; return s }
  it('Mutes walk their beat, a stop a turn, round and round', () => {
    const m = MISSIONS['contract-scrapyard']!, beat = m.units.find((u) => u.id === 'mute-1')!.beat!
    let s = prepare('contract-scrapyard', 3, {}, undefined, SECOND).state
    const seen: string[] = [String(at(unitOf(s, 'mute-1')))]
    while (seen.length < 4 && !s.over) { const was = s.time; s = play(s, sideOf(s, s.acting!) === 'crew' ? waits(s) : foeTurn(s)).state; const now = String(at(unitOf(s, 'mute-1'))); if (now !== seen.at(-1) && s.time > was) seen.push(now) }
    expect(seen.slice(0, 4)).toEqual([...beat.slice(0, 4).map(String)])
  })
  it('a lift takes whoever’s on it up to the ledge', () => {
    const s = prepare('contract-scrapyard', 3, {}, undefined, SECOND).state, her = unitOf(s, s.acting!)
    ;[her.x, her.z] = [8, 6]
    const lift = s.mission.switches!.find((w) => w.does === 'lift')!, after = play(s, { unit: her.id, to: [8, 6], use: lift.id }).state
    expect(after.used).toContain('lift')
    expect(Number(after.mission.heights[6]![9])).toBe(2)
  })
  it('an airlock’s vacuum drags everybody in its line two tiles toward it', () => {
    const s = prepare('contract-hold', 3, {}, undefined, SECOND).state, her = unitOf(s, s.acting!), foe = unitOf(s, 'left')
    ;[her.x, her.z] = [0, 2]
    ;[foe.x, foe.z] = [5, 4]
    const after = play(s, { unit: her.id, to: [0, 2], use: 'airlock' }).state
    expect(same(at(unitOf(after, 'left')), [3, 4])).toBe(true)
  })
  it('is played on its next twist each time it’s won', () => {
    const world = { random: () => () => 0.4, bond: (her: string) => viewBond(her, { tier: null, bar: 0 }) } as unknown as World
    const begun = (won: number) => rpg.apply({ ...rpg.start(world), won: { 'contract-tanks': won } } as RpgState, { type: 'rpg/begin', encounter: 'contract-tanks', party: ['a', 'b', 'c', 'd', 'e'] }, world).state.fight!
    expect([begun(0).terms, begun(1).terms, begun(4).terms]).toEqual([{ variation: 0 }, { variation: 1 }, { variation: 4 }])
    expect(run('contract-tanks', 1).mission.units.some((u) => u.id === 'mute-2')).toBe(false)
    expect(prepare('contract-tanks', 3, {}, undefined, SECOND, { variation: 4 }).state.mission.units.some((u) => u.id === 'mute-2')).toBe(true)
  })
})
