// Cyberpunk's last foes (docs/foes.md): the five capitals' Heralds and the ten Queens, each by the six rules every mission passes
// (docs/rpg/definition.md §6), and a Queen's rig as part of the board.
import { describe, expect, it } from 'vitest'
import { at, boardFor, CAPITALS, careful, distance, fateOf, foeTurn, hush, HUSHES, MISSIONS, operationOf, play, prepare, QUEENS, replay, result, rushes, setupOf, sideOf, slotOf, step, SYSTEMS, unitOf, waits, WAYS, type Crew, type Fight, type Mission, type Player, type State } from './index'
import { reachable } from './reach'
import { take } from './turn'

const crew = (level: number, rank: 1 | 2 | 3 | 4 | 5): Crew => Object.fromEntries(['her', 'blade', 'gun', 'net', 'med'].map((id) => [id, { level, ranks: { bulwark: rank, thruster: rank, launcher: rank, deck: rank, med: rank } }]))
/** The second act's Leaders, and the fourth act's crew: job ranks rise with the acts (definition section 10). */
const SECOND = crew(8, 2), FOURTH = crew(16, 3)
const ALL = [...CAPITALS.map((m) => [m.id, 'herald', SECOND] as const), ...QUEENS.map((m) => [m.id, 'queen', FOURTH] as const)]
/** A whole fight. A Queen's can be ninety turns of the game's own player, so it lets the worker breathe every few, and a slow machine
 * never holds up the runner's own messages (#294). */
async function fight(mission: string, player: Player, c: Crew, seed = 7): Promise<Fight> {
  let f = prepare(mission, seed, {}, undefined, c)
  while (!f.state.over && f.turns.length < 90) {
    f = step(f, player(f.state))
    if (f.turns.length % 5 === 0) await new Promise((r) => setImmediate(r))
  }
  return f
}
/** The first of the careful player's fights she wins. */
async function firstWin(mission: string, c: Crew): Promise<{ f: Fight; seed: number } | undefined> {
  for (let seed = 0; seed < 12; seed += 1) { const f = await fight(mission, careful(0.85, seed), c, seed); if (f.state.over?.won) return { f, seed } }
}
/** How often that player wins, over that many seeds. */
async function wins(mission: string, good: number, n: number, c: Crew): Promise<number> {
  let won = 0
  for (let i = 0; i < n; i += 1) if ((await fight(mission, careful(good, i), c, i)).state.over?.won) won += 1
  return won / n
}

describe.each(ALL)('%s, by the six rules', (id, rank, c) => {
  const m: Mission = MISSIONS[id]!
  it('is hers: one of the ninety, fighting her people’s way, with everybody of hers doing the same', () => {
    const lead = m.units.find((u) => u.tier === rank && u.slot)!, slot = slotOf(lead.slot!)!
    expect([slot.rank, lead.way]).toEqual([rank, WAYS[slot.people]])
    for (const u of m.units.filter((k) => k.side === 'foe')) expect(u.way, u.id).toBe(WAYS[slot.people])
    expect(m.goal).toMatchObject({ kind: 'beat', unit: lead.id })
  })
  it.each([['waits', waits], ['only runs at her', rushes]] as const)('1 and 2. is lost by somebody who only %s', async (_, player) => {
    for (const seed of [1, 7]) expect((await fight(id, player, c, seed)).state.over).toMatchObject({ won: false })
  }, 120_000)
  it('3. a quarter of the board is off the ground, on two levels or more', () => {
    const levels = [...m.heights.join('')].map(Number)
    expect(levels.filter(Boolean).length / levels.length).toBeGreaterThanOrEqual(0.25)
    expect(Math.max(...levels)).toBeGreaterThanOrEqual(2)
  })
  it('4, 5 and 6. there’s something on the board to use, something changes by round three, and something worth fetching', () => {
    expect(m.cover.some((c) => c.holds)).toBe(true)
    expect(m.units.some((u) => u.arrives && u.first <= 300) && m.counts.some((k) => k.at <= 300)).toBe(true)
    expect(m.prizes).toHaveLength(1)
  })
  it('can be won, plays back the same, and says who went home free', async () => {
    // The same careful player as below: right 17 turns in 20, on the first seed she wins.
    const { f, seed } = (await firstWin(id, c))!
    expect(f.state.over).toEqual({ won: true })
    expect(replay(id, seed, f.turns, {}, undefined, c).state).toEqual(f.state)
    expect(result(f, { her: 'h1' })!.barSpent).toEqual({ h1: m.bar })
  }, 60_000)
  it('is fair: random taps hardly ever win, and good choices win most of the time', async () => {
    expect(await wins(id, 0, 6, c)).toBeLessThan(0.17)
    // Over sixteen seeds they’re each between a half and nine in ten, and most of them about three in four (docs/foes.md). Here it’s eight.
    const good = await wins(id, 0.85, 8, c)
    expect(good).toBeGreaterThan(0.4)
    expect(good).toBeLessThan(0.97)
  }, 180_000)
})

describe('a Queen is part of the board', () => {
  const Q = 'queen-arclight-outer'
  const begun = () => prepare(Q, 7, {}, undefined, FOURTH).state
  it('is three tiles wide: her Core up on top, her arms and Legs round it, and they’re what fights', () => {
    const m = MISSIONS[Q]!, core = m.units.find((u) => u.id === 'queen')!, limbs = m.units.filter((u) => u.limb)
    expect(limbs.map((u) => u.limb).sort()).toEqual(['left', 'legs', 'right'])
    for (const u of limbs) expect(distance(u.at, core.at)).toBe(1)
    expect(Number(m.heights[core.at[1]]![core.at[0]])).toBeGreaterThan(Math.max(...limbs.map((u) => Number(m.heights[u.at[1]]![u.at[0]]))))
    for (const u of [core, ...limbs]) expect(fateOf(u)).toBe('ends')
  })
  it('keeps her Core out of reach of anybody who isn’t up there with her', () => {
    const s = begun(), core = unitOf(s, 'queen')
    expect(core.hidden).toBe(true)
    // Nothing reaches the summit until a limb that's in the way has broken.
    const crewIds = s.units.filter((u) => sideOf(s, u.id) === 'crew' && !setupOf(s.mission, u.id).fixed).map((u) => u.id)
    for (const id of crewIds) expect(reachable({ ...s, acting: id }, id).some((p) => distance(p.to, at(core)) <= 1)).toBe(false)
  })
  it('gives up the way up a piece at a time: a broken limb comes apart into light, and its tile is ground to stand on', () => {
    const s = begun(), left = unitOf(s, 'left'), her = unitOf(s, 'blade')
    left.kneels = true
    ;[her.x, her.z] = [3, 2]
    expect(reachable({ ...s, acting: 'blade' }, 'blade').some((p) => p.to[0] === 4 && p.to[1] === 2)).toBe(true)
  })
  it('only lets somebody beside her strike her Core', () => {
    const s = begun(), blade = unitOf(s, 'blade'), left = unitOf(s, 'left')
    left.kneels = true; left.here = true
    ;[blade.x, blade.z] = [4, 2]
    const acting = { ...s, acting: 'blade' } as State
    expect(() => take(acting, { unit: 'blade', to: [4, 2], strike: { target: 'queen', arm: 'right' } })).not.toThrow()
    const her = unitOf(s, 'her')
    ;[her.x, her.z] = [5, 5]
    expect(() => take({ ...s, acting: 'her' }, { unit: 'her', to: [5, 5], strike: { target: 'queen', arm: 'right' } })).toThrow()
  })
})

describe('the tenth way (the book’s, #249)', () => {
  it('comes in from the flank that isn’t lit: a blow from the front lands on her side, and the forecast says which', () => {
    let s = prepare('capital-virelai', 7, {}, undefined, SECOND).state
    const froms: string[] = []
    while (!s.over && froms.length < 6 && s.time < 600) {
      const acting = s.acting!, theirs = sideOf(s, acting) === 'foe'
      const turn = theirs ? foeTurn(s) : waits(s), { state, cues } = play(s, turn)
      // Whoever Covers takes it on her front, by rule (RG30), so only the one she struck counts.
      if (theirs && turn.strike) for (const c of cues) if (c.kind === 'attack' && c.unit === acting && c.target === turn.strike.target) froms.push(c.from)
      s = state
    }
    expect(froms.length).toBeGreaterThan(0)
    expect(froms).not.toContain('front')
  })
})

describe('what becomes of them', () => {
  it('a Herald goes home free, and a Queen ends', async () => {
    const h = (await firstWin('capital-arclight', SECOND))!.f
    expect(result(h, { her: 'h1' })?.won).toBe(true)
    expect(fateOf(setupOf(h.state.mission, 'herald'))).toBe('freed')
    expect(fateOf(setupOf(MISSIONS['queen-nacre-inner']!, 'queen'))).toBe('ends')
  }, 60_000)
})

describe('the game’s last two fights (docs/foes.md, "Where they’re fought")', () => {
  it('are the Concord’s inner Queen and the Hush’s outer one, the story’s by slot, each road the third act’s', () => {
    expect(['road', 'objective'].map((f) => boardFor(`story/finale-1/${f}`))).toEqual(['the-relay-3', 'queen-arclight-inner'])
    expect(['road', 'objective'].map((f) => boardFor(`story/finale-2/${f}`))).toEqual(['the-sweep-3', 'hush-arclight'])
    // Both finales are sent the same two Queens: each takes the one it's about.
    const sent = ['nacre.outer.queen', 'virelai.inner.queen']
    expect([boardFor('story/finale-1/objective', sent), boardFor('story/finale-2/objective', sent)]).toEqual(['queen-virelai-inner', 'hush-nacre'])
    expect(['story/finale-1/road', 'story/finale-2/objective'].map(operationOf)).toEqual(['story/finale-1', 'story/finale-2'])
  })
  it('fights an outer Queen in the Hush on her own board, so her node’s tuning holds there', () => {
    for (const system of SYSTEMS) expect({ ...hush(system), id: '' }).toEqual({ ...MISSIONS[`queen-${system}-outer`]!, id: '' })
    expect(HUSHES.map((m) => MISSIONS[m.id] === m)).toEqual(SYSTEMS.map(() => true))
  })
})
