// The first release's three lead fights (docs/foes.md), by the six rules every mission passes (docs/rpg/definition.md §6), and each
// about its people's way.
import { describe, expect, it } from 'vitest'
import { advice, aimedAt, at, distance, foeTurn, MISSIONS, openExits, play, prepare, replay, result, sideOf, slotOf, step, strikes, turnsOf, unitOf, WAYS, type Crew, type Fight, type Mission, type State, type Terms, type Turn } from './index'
import { roll } from './rng'

/** By the third act a crew has learned something. */
const LATER: Crew = Object.fromEntries(['her', 'blade', 'gun', 'net', 'med'].map((id) => [id, { level: 12, ranks: { bulwark: 3, thruster: 3, launcher: 3, deck: 3, med: 3 } }]))
// The conductor, the first release's pair's Herald, is in `heralds.test.ts` with the other nineteen.
const LEADS = [['the-challenge', 'lieutenant', undefined], ['the-last-way', 'lieutenant', undefined]] as const
type Player = (s: State) => Turn
const begin = (mission: string, seed: number, crew?: Crew, terms?: Terms) => prepare(mission, seed, {}, undefined, crew, terms)
function fight(mission: string, player: Player, crew?: Crew, seed = 7): Fight {
  let f = begin(mission, seed, crew)
  while (!f.state.over && f.turns.length < 80) f = step(f, player(f.state))
  return f
}
const waits: Player = (s) => { const u = unitOf(s, s.acting!); return { unit: u.id, to: [u.x, u.z] } }
const rushes = (lead: string): Player => (s) => {
  const o = strikes(s, s.acting!, lead)[0], her = at(unitOf(s, lead))
  return o ? { unit: s.acting!, to: o.to, strike: { target: o.target, arm: o.arm } } : turnsOf(s).filter((t) => !t.strike && !t.job && !t.sign && !t.use && !t.smash).reduce((a, b) => (distance(b.to, her) < distance(a.to, her) ? b : a))
}
const brawls: Player = (s) => { const o = strikes(s, s.acting!)[0]; return o ? { unit: s.acting!, to: o.to, strike: { target: o.target, arm: o.arm } } : waits(s) }

describe.each(LEADS)('%s, by the six rules', (id, lead, crew) => {
  const m: Mission = MISSIONS[id]!
  it.each([['waits', waits], ['rushes her', rushes(lead)], ['strikes whoever’s nearest', brawls]] as const)('1 and 2. is lost by somebody who only %s', (_, player) => { expect(fight(id, player, crew).state.over).toMatchObject({ won: false }) })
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
  it('is hers: one of the ninety, fighting her people’s way, with everybody behind her doing the same', () => {
    const her = m.units.find((u) => u.id === lead)!, slot = slotOf(her.slot!)!
    expect([her.tier, her.way]).toEqual([slot.rank, slot.way])
    for (const u of m.units.filter((k) => k.side === 'foe')) expect(u.way).toBe(WAYS[slot.people])
    expect(m.goal).toMatchObject({ kind: 'beat', unit: lead })
  })
  it('can be won, plays back the same, and says she’s free', () => {
    const f = fight(id, (s) => advice(s).turn, crew)
    expect(f.state.over).toEqual({ won: true })
    expect(replay(id, 7, f.turns, {}, undefined, crew).state).toEqual(f.state)
    expect(result(f, { her: 'h1' })!.barSpent).toEqual({ h1: m.bar })
  })
  it('is fair: random taps hardly ever win, and good choices win about three in four', async () => {
    // It lets the worker breathe between fights, so a long run doesn't hold up the runner's own messages (#294).
    const wins = async (g: number, n: number) => {
      let won = 0
      for (let i = 0; i < n; i += 1) {
        if (fight(id, (s) => {
          if (roll('good', s.turns, 'player', 'choice', i) < g) return advice(s).turn
          const all = turnsOf(s), hits = all.filter((t) => t.strike), pool = hits.length && roll('hit', s.turns, 'player', 'choice', i) < 0.7 ? hits : all
          return pool[Math.floor(roll('any', s.turns, 'player', 'choice', i) * pool.length)]!
        }, crew, i).state.over?.won) won += 1
        await new Promise((r) => setImmediate(r))
      }
      return won / n
    }
    expect(await wins(0, 30)).toBeLessThan(0.1)
    // On any forty seeds. Over a hundred it's 72 or 73 for each of them.
    const good = await wins(0.85, 40)
    expect(good).toBeGreaterThan(0.55)
    expect(good).toBeLessThan(0.92)
  }, 60_000)
})

describe('the challenge', () => {
  it('her cannon follows whoever she’s picked, and whoever stands beside that one, but never comes down on her', () => {
    let { state } = begin('the-challenge', 7)
    while (!state.duel) state = play(state, sideOf(state, state.acting!) === 'crew' ? waits(state) : foeTurn(state)).state
    const them = at(unitOf(state, state.duel.whom)), under = aimedAt(state, 'blow')
    expect(under.map(String)).toContain(String(them))
    expect(under.every((t) => distance(t, them) <= 1)).toBe(true)
    while (state.time < 290) state = play(state, sideOf(state, state.acting!) === 'crew' ? waits(state) : foeTurn(state)).state
    expect(unitOf(state, 'lieutenant').hp.right).toBe(20)
  })
})
describe('the last way', () => {
  it('she shuts the ways through one a turn until there’s one, and her cannon’s on that', () => {
    let { state } = begin('the-last-way', 7)
    const seen = [openExits(state).length]
    while (state.time < 250 && !state.over) { state = play(state, sideOf(state, state.acting!) === 'crew' ? waits(state) : foeTurn(state)).state; if (openExits(state).length !== seen.at(-1)) seen.push(openExits(state).length) }
    // The first was shut before any of yours had moved.
    expect([MISSIONS['the-last-way']!.exits!.length, seen]).toEqual([3, [2, 1]])
    expect(aimedAt(state, 'blow').map(String)).toContain(String(openExits(state)[0]!.tiles[0]))
  })
})
describe('the conductor', () => {
  it('brings back the Lieutenant as you left her: heavier where you broke her, and lighter across', () => {
    const back = (part?: 'left' | 'right') => unitOf(begin('the-conductor', 7, LATER, part && { scars: { 'arclight.outer.lieutenant-1': part } }).state, 'back').hp
    const [plain, right, left] = [back(), back('right'), back('left')]
    expect([right.right > plain.right, right.left < plain.left, left.left > plain.left, left.right < plain.right]).toEqual([true, true, true, true])
    expect(MISSIONS['the-conductor']!.units.find((u) => u.id === 'back')!.retreats).toBeUndefined()
  })
})
