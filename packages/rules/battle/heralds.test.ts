// Every pair's Herald (docs/foes.md, "A Herald for every pair"): twenty boards, each by the six rules every mission passes
// (docs/rpg/definition.md §6), with both of the pair's Lieutenants back beside her.
import { describe, expect, it } from 'vitest'
import { boardFor, careful, HERALDS, heraldBoard, MISSIONS, prepare, replay, result, rushes, slotOf, step, unitOf, waits, WAYS, type Crew, type Fight, type Mission, type Player } from './index'

/** By the third act a crew has learned something: job ranks of three (definition section 10). */
const LATER: Crew = Object.fromEntries(['her', 'blade', 'gun', 'net', 'med'].map((id) => [id, { level: 12, ranks: { bulwark: 3, thruster: 3, launcher: 3, deck: 3, med: 3 } }]))
/** A whole fight. It lets the worker breathe every few turns, so a slow machine never holds up the runner's own messages (#294). */
async function fight(mission: string, player: Player, seed = 7): Promise<Fight> {
  let f = prepare(mission, seed, {}, undefined, LATER)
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

describe.each(HERALDS.map((m) => m.id))('%s, by the six rules', (id) => {
  const m: Mission = MISSIONS[id]!
  it('is hers: a pair’s Herald, with both of the pair’s Lieutenants back, each fighting her own people’s way', () => {
    const her = m.units.find((u) => u.id === 'herald')!, slot = slotOf(her.slot!)!, system = slot.people.split('.')[0]
    expect([slot.rank, her.way, heraldBoard(her.slot!)]).toEqual(['herald', WAYS[slot.people], id])
    const back = m.units.filter((u) => u.tier === 'lieutenant').map((u) => [slotOf(u.slot!)!.people, u.way, u.again, u.retreats])
    expect(back).toEqual([[`${system}.outer`, WAYS[`${system}.outer`], true, undefined], [`${system}.inner`, WAYS[`${system}.inner`], true, undefined]])
    for (const u of m.units.filter((k) => k.side === 'foe' && k.tier !== 'lieutenant')) expect(u.way, u.id).toBe(WAYS[slot.people])
    expect([m.goal, m.after?.from]).toEqual([expect.objectContaining({ kind: 'beat', unit: 'herald' }), 'the-approach'])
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
    expect(m.prizes).toHaveLength(1)
  })
  it('can be won, plays back the same, and says who went home free', async () => {
    let seed = 0, f = await fight(id, careful(0.85, 0), 0)
    while (!f.state.over?.won && seed < 11) { seed += 1; f = await fight(id, careful(0.85, seed), seed) }
    expect(f.state.over).toEqual({ won: true })
    expect(replay(id, seed, f.turns, {}, undefined, LATER).state).toEqual(f.state)
    expect(result(f, { her: 'h1' })!.barSpent).toEqual({ h1: m.bar })
  }, 60_000)
  it('is fair: random taps hardly ever win, and good choices win most of the time', async () => {
    expect(await wins(id, 0, 6)).toBeLessThan(0.17)
    // Over sixteen seeds they're between nine and fourteen (docs/foes.md). Here it's eight.
    const good = await wins(id, 0.85, 8)
    expect(good).toBeGreaterThan(0.4)
    expect(good).toBeLessThan(0.97)
  }, 180_000)
})

describe('a pair’s Herald', () => {
  it('is fought on her own stage after the approach, whichever pair it is', () => {
    expect(boardFor('pair/1/expedition/objective', ['arclight.outer.lieutenant-1', 'arclight.inner.lieutenant-1', 'arclight.outer.herald-1'])).toEqual(['the-approach', 'the-conductor'])
    expect(boardFor('pair/20/expedition/objective', ['virelai.outer.lieutenant-4', 'virelai.inner.lieutenant-4', 'virelai.inner.herald-1'])).toEqual(['the-approach', 'herald-virelai-inner-1'])
    expect(boardFor('pair/7/expedition/road', ['nacre.outer.lieutenant-2', 'nacre.inner.lieutenant-2', 'nacre.outer.herald-2'])).toBe('the-relay-3')
    // A capital's Herald, or one waiting for later parties, isn't a pair's.
    expect([heraldBoard('arclight.inner.herald-3'), heraldBoard('nacre.inner.herald-2')]).toEqual([undefined, undefined])
    expect(new Set(HERALDS.map((h) => h.id)).size).toBe(20)
  })
  it('has both of them back as the five left them: each heavier where she was broken, by her own slot', () => {
    const cast = ['cindervale.outer.lieutenant-3', 'cindervale.inner.lieutenant-3', 'cindervale.outer.herald-3']
    const hp = (scars?: Record<string, 'left' | 'right'>) => { const s = prepare('herald-cindervale-outer-3', 7, {}, undefined, LATER, { cast, ...(scars && { scars }) }).state; return [unitOf(s, 'back').hp, unitOf(s, 'back-2').hp] }
    const [plain, scarred] = [hp(), hp({ 'cindervale.outer.lieutenant-3': 'right', 'cindervale.inner.lieutenant-3': 'left' })]
    expect([scarred[0]!.right > plain[0]!.right, scarred[0]!.left < plain[0]!.left, scarred[1]!.left > plain[1]!.left, scarred[1]!.right < plain[1]!.right]).toEqual([true, true, true, true])
  })
  it('is never brought down by her own Lieutenants’ big attacks', () => {
    let f = prepare('the-conductor', 7, {}, undefined, LATER)
    const her = unitOf(f.state, 'herald')
    ;[her.x, her.z] = [3, 6]
    while (!f.state.over && f.state.time < 340) f = step(f, waits(f.state))
    expect(unitOf(f.state, 'herald').kneels).toBe(false)
  })
})
