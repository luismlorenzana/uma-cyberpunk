// Every people's Lieutenant (docs/foes.md, "A board for every way"): the eight boards beside the first release's two, each by the six
// rules every mission passes (docs/rpg/definition.md §6), and who's on a board coming from the story.
import { describe, expect, it } from 'vitest'
import { careful, castOn, LIEUTENANTS, MISSIONS, prepare, replay, result, rushes, slotOf, step, unitOf, waits, WAYS, type Fight, type Mission, type Player } from './index'

/** A whole fight. It lets the worker breathe every few turns, so a slow machine never holds up the runner's own messages (#294). */
async function fight(mission: string, player: Player, seed = 7): Promise<Fight> {
  let f = prepare(mission, seed)
  while (!f.state.over && f.turns.length < 90) {
    f = step(f, player(f.state))
    if (f.turns.length % 5 === 0) await new Promise((r) => setImmediate(r))
  }
  return f
}
async function wins(mission: string, good: number, n: number): Promise<number> {
  let won = 0
  for (let i = 0; i < n; i += 1) if ((await fight(mission, careful(good, i), i)).state.over?.won) won += 1
  return won / n
}

describe.each(LIEUTENANTS.map((m) => m.id))('%s, by the six rules', (id) => {
  const m: Mission = MISSIONS[id]!
  it('is hers: a Lieutenant of that people, fighting their way, with everybody of hers doing the same, and she leaves at half her Core', () => {
    const her = m.units.find((u) => u.id === 'lieutenant')!, slot = slotOf(her.slot!)!
    expect([slot.rank, her.way, `lieutenant-${slot.people.replace('.', '-')}`]).toEqual(['lieutenant', WAYS[slot.people], id])
    for (const u of m.units.filter((k) => k.side === 'foe')) expect(u.way, u.id).toBe(WAYS[slot.people])
    expect([m.goal, her.retreats, m.counts[0]!.unit]).toEqual([expect.objectContaining({ kind: 'beat', unit: 'lieutenant' }), true, 'lieutenant'])
  })
  it.each([['waits', waits], ['only runs at her', rushes]] as const)('1 and 2. is lost by somebody who only %s', async (_, player) => {
    for (const seed of [1, 7]) expect((await fight(id, player, seed)).state.over).toMatchObject({ won: false })
  }, 120_000)
  it('3. a quarter of the board is off the ground, on two levels', () => {
    const levels = [...m.heights.join('')].map(Number)
    expect(levels.filter(Boolean).length / levels.length).toBeGreaterThanOrEqual(0.25)
    expect(new Set(levels).size).toBe(3)
  })
  it('4, 5 and 6. there’s something on the board to use, more of them by round three, and something worth fetching', () => {
    expect(m.cover.some((c) => c.holds)).toBe(true)
    expect(m.units.filter((u) => u.arrives && u.first < 300).length).toBeGreaterThanOrEqual(2)
    expect(m.counts.every((k) => k.at < 300)).toBe(true)
    expect(m.prizes).toHaveLength(1)
  })
  it('can be won, plays back the same, and says she’s free', async () => {
    let seed = 0, f = await fight(id, careful(0.85, 0), 0)
    while (!f.state.over?.won && seed < 11) { seed += 1; f = await fight(id, careful(0.85, seed), seed) }
    expect(f.state.over).toEqual({ won: true })
    expect(replay(id, seed, f.turns).state).toEqual(f.state)
    expect(result(f, { her: 'h1' })!.barSpent).toEqual({ h1: m.bar })
  }, 60_000)
  it('is fair: random taps hardly ever win, and good choices win most of the time', async () => {
    expect(await wins(id, 0, 6)).toBeLessThan(0.17)
    // Over sixteen seeds they're between ten and fourteen (docs/foes.md). Here it's eight.
    const good = await wins(id, 0.85, 8)
    expect(good).toBeGreaterThan(0.4)
    expect(good).toBeLessThan(0.97)
  }, 180_000)
})

describe('who’s on the board comes from the story', () => {
  it('each slot it sends takes the place of the board’s own of the same people and rank', () => {
    const m = castOn(MISSIONS['the-conductor']!, ['arclight.outer.lieutenant-3', 'arclight.inner.lieutenant-3', 'arclight.outer.herald-3'])
    expect(m.units.filter((u) => u.slot).map((u) => [u.id, u.slot])).toEqual([['herald', 'arclight.outer.herald-3'], ['back', 'arclight.outer.lieutenant-3'], ['back-2', 'arclight.inner.lieutenant-3']])
    // Another people's, or a rank the board hasn't got, stays home.
    expect(castOn(MISSIONS['lieutenant-nacre-outer']!, ['nacre.inner.lieutenant-2', 'nacre.outer.herald-1']).units.find((u) => u.id === 'lieutenant')!.slot).toBe('nacre.outer.lieutenant-1')
    expect(castOn(MISSIONS['capital-arclight']!, ['arclight.inner.herald-3']).units.find((u) => u.id === 'herald')!.slot).toBe('arclight.inner.herald-3')
  })
  it('is kept with the fight, so it plays back as hers', () => {
    const terms = { cast: ['virelai.inner.lieutenant-4'] }, f = prepare('lieutenant-virelai-inner', 3, {}, undefined, undefined, terms)
    expect(f.state.mission.units.find((u) => u.id === 'lieutenant')!.slot).toBe('virelai.inner.lieutenant-4')
    expect(replay('lieutenant-virelai-inner', 3, [], {}, undefined, undefined, f.terms).state).toEqual(f.state)
  })
  it('and what she remembers of you is hers: the part broken on her own board, by her slot', () => {
    const back = (scars?: Record<string, 'right'>) => unitOf(prepare('the-conductor', 7, {}, undefined, undefined, { cast: ['arclight.outer.lieutenant-2'], ...(scars && { scars }) }).state, 'back').hp.right
    expect(back({ 'arclight.outer.lieutenant-2': 'right' })).toBeGreaterThan(back())
    expect(back({ 'arclight.outer.lieutenant-1': 'right' })).toBe(back())
  })
})
