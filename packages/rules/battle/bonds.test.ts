// Partners, what a bond does, the Captain's Orders, and losing (docs/rpg/definition.md §10 to §12 and §14).
import { battleOrder, viewBond, type HeroineId } from '@luismlorenzana/uma-engine'
import { describe, expect, it } from 'vitest'
import { advice, battleOf, begin, canPick, cantSay, forecast, joiners, MISSIONS, onTerms, orbitTiles, pairMoves, PARTNER_AT, partnerRank, play, prepare, replay, result, rigged, seatsOf, sideOf, step, take, unitOf, type Difficulty, type Fight, type Mission, type Order, type Part, type Rig, type State, type Tile, type Turn, type UnitSetup, wayOut } from './index'

const HP: Record<Part, number> = { core: 30, left: 12, right: 12, legs: 14 }
const rig = (id: string, side: 'crew' | 'foe', at: Tile, more: Partial<UnitSetup> = {}): UnitSetup => ({
  id, side, at, face: side === 'crew' ? 'N' : 'S', hp: HP, arms: { left: null, right: 'rifle' }, charge: 0, move: 4, climb: 1, every: 100, first: side === 'crew' ? 0 : 50, reactions: [], ...more,
})
const board = (units: UnitSetup[], more: Partial<Mission> = {}): Mission => ({ id: 'test', heights: Array.from({ length: 7 }, () => '0000000'), blocked: [], cover: [], units, counts: [], goal: { kind: 'cancel', count: 'none' }, rewinds: 1, ...more })
const start = (units: UnitSetup[], more: Partial<Mission> = {}): State => begin(board(units, more), 1).state
const spot = (s: State, id: string) => [unitOf(s, id).x, unitOf(s, id).z]
const a = (at: Tile, more: Partial<UnitSetup> = {}) => rig('a', 'crew', at, more)
const b = (at: Tile, more: Partial<UnitSetup> = {}) => rig('b', 'crew', at, { first: 60, ...more })
const x = (at: Tile, more: Partial<UnitSetup> = {}) => rig('x', 'foe', at, more)
const shoot = (to: Tile, more: Partial<NonNullable<Turn['strike']>> = {}): Turn & { strike: NonNullable<Turn['strike']> } => ({ unit: 'a', to, strike: { target: 'x', arm: 'right', part: 'core', ...more } })
const says = (s: State, ...orders: Order[]) => take(s, { unit: s.acting!, to: spot(s, s.acting!) as unknown as Tile, orders })

describe('partners', () => {
  const pair = (rank: 1 | 2 | 3) => ({ partners: { b: rank } })
  it('rank counts missions together and nothing else', () => { expect([0, ...PARTNER_AT].map(partnerRank)).toEqual([0, 1, 2, 3]) })
  it('1. join each other in full', () => {
    const s = (more: Partial<UnitSetup> = {}) => forecast(start([a([3, 6], more), b([3, 0], { charge: 1, reactions: ['join'] }), x([3, 3])]), shoot([3, 6])).by.map((h) => h.amount)
    expect([s(pair(1)), s()]).toEqual([[10, 15], [10, 7]])
  })
  it('2. Cover each other once for nothing', () => {
    const s = start([x([3, 0], { first: 0, every: 10 }), a([3, 3], { first: 70 }), b([4, 3], { first: 80, partners: { a: 2 }, arms: { left: 'shield', right: null }, reactions: ['cover'] })])
    const shot: Turn = { unit: 'x', to: [3, 0], strike: { target: 'a', arm: 'right', part: 'core' } }, once = play(s, shot).state
    expect([unitOf(once, 'a').hp.core, unitOf(once, 'b').hp.core]).toEqual([30, 25])
    expect(unitOf(play(once, shot).state, 'a').hp.core).toBe(20)
  })
  it('3. have a move of their own: both at once, harder, and nobody answers', () => {
    const s = (more: Partial<UnitSetup> = {}) => start([a([3, 6], { charge: 0, ...pair(3), ...more }), b([3, 0], { charge: 1 }), x([3, 3], { charge: 3, reactions: ['counter'], hp: { ...HP, core: 60 } })])
    expect(pairMoves(s(), 'a').some((o) => o.to.join() === '3,6' && o.pair === 'b')).toBe(true)
    const { state, cues } = take(s(), shoot([3, 6], { pair: 'b' }))
    expect(cues.flatMap((c) => (c.kind === 'hit' ? [[c.by, c.amount]] : []))).toEqual([['strike', 15], ['pair', 22]])
    expect([unitOf(state, 'a').charge, unitOf(state, 'b').charge, state.happened]).toEqual([0, 0, [{ kind: 'first-pair', by: 'a', whom: 'b' }]])
    // Once a mission, only all the way, and told only the first time.
    expect(() => take({ ...state, acting: 'a' }, shoot([3, 6], { pair: 'b' }))).toThrow('They can’t do that together from there.')
    expect(pairMoves(s(pair(2)), 'a')).toEqual([])
    expect(take(s({ moved: ['b'] }), shoot([3, 6], { pair: 'b' })).state.happened).toEqual([])
  })
})

describe('what a bond does', () => {
  it('Friend, “Got you”: takes the blow for somebody about to fall, with no Charge and no shield, once', () => {
    const s = (core: number, perks: UnitSetup['perks']) => start([x([3, 0], { first: 0, every: 10 }), a([3, 3], { first: 70, hp: { ...HP, core } }), b([4, 3], { first: 80, ...(perks && { perks }) })])
    const shot: Turn = { unit: 'x', to: [3, 0], strike: { target: 'a', arm: 'right', part: 'core' } }
    const saved = play(s(8, { friend: true }), shot).state
    expect([unitOf(saved, 'a').kneels, unitOf(saved, 'b').hp.core, saved.happened]).toEqual([false, 20, [{ kind: 'covered', by: 'b', whom: 'a' }]])
    expect(unitOf(play(saved, shot).state, 'a').kneels).toBe(true)
    // Not for a scratch, and not without it lit.
    expect(unitOf(play(s(30, { friend: true }), shot).state, 'b').hp.core).toBe(30)
    expect(unitOf(play(s(8, { friend: false }), shot).state, 'a').kneels).toBe(true)
  })
  it('Friend, a follow-up: she joins a crewmate’s hit once a mission, for nothing, with no Charge and no habit of joining (power.md)', () => {
    const s = (perks?: UnitSetup['perks']) => start([a([3, 6]), b([3, 0], { ...(perks && { perks }) }), x([3, 3])])
    const joins = (r: { cues: readonly { kind: string; by?: string }[] }) => r.cues.filter((c) => c.kind === 'hit' && c.by === 'join').length
    const lit = take(s({ friend: true }), shoot([3, 6]))
    expect([joins(lit), unitOf(lit.state, 'b').charge, forecast(s({ friend: true }), shoot([3, 6])).by.map((h) => h.amount)]).toEqual([1, 0, [10, 7]])
    // Once a mission, and not without it lit.
    expect(joins(take({ ...lit.state, acting: 'a' }, shoot([3, 6])))).toBe(0)
    expect(joins(take(s(), shoot([3, 6])))).toBe(0)
    // Somebody who'd have joined anyway keeps her Charge the first time.
    const both = take(start([a([3, 6]), b([3, 0], { perks: { friend: true }, charge: 1, reactions: ['join'] }), x([3, 3])]), shoot([3, 6]))
    expect([joins(both), unitOf(both.state, 'b').charge]).toEqual([1, 1])
  })
  it('Friend’s follow-up keeps the join’s rules: never after a break, never on a Collared woman, and it doesn’t use up her Cover (§11)', () => {
    const joins = (r: { cues: readonly { kind: string; by?: string }[] }) => r.cues.filter((c) => c.kind === 'hit' && c.by === 'join').length
    // A hit that breaks the part spills her Charge: nobody joins it, the Friend's follow-up included, and it's still there for next time.
    const broke = take(start([a([3, 6]), b([3, 0], { perks: { friend: true } }), x([3, 3], { hp: { ...HP, core: 8 } })]), shoot([3, 6]))
    expect(joins(broke)).toBe(0)
    expect(unitOf(broke.state, 'b').once).not.toContain('follow')
    // A Collared woman is never a target to join.
    const held = start([a([3, 6]), b([3, 0], { perks: { friend: true } }), x([3, 3], { collar: { march: 1, route: [[3, 3], [4, 3]] }, first: 999 })])
    expect(joiners(held, 'a', 'x')).toEqual([])
    // The follow-up and the Friend's Cover are two once-a-mission things: one never spends the other.
    const lit = take(start([a([3, 6]), b([3, 0], { perks: { friend: true } }), x([3, 3])]), shoot([3, 6]))
    expect([unitOf(lit.state, 'b').once.includes('follow'), unitOf(lit.state, 'b').once.includes('friend')]).toEqual([true, false])
  })
  it('Trusted, “Your turn”: picks who goes after her, wherever that woman was', () => {
    const s = start([a([3, 6], { perks: { trusted: true } }), b([0, 6], { first: 400 }), x([3, 0], { first: 10 })])
    const on = play(s, { unit: 'a', to: [3, 6], next: 'b' }).state
    expect([on.acting, canPick({ ...on }, 'a', 'b')]).toEqual(['b', false])
    expect(() => take(start([a([3, 6]), b([0, 6]), x([3, 0])]), { unit: 'a', to: [3, 6], next: 'b' })).toThrow('She can’t pick her.')
    expect(() => take(s, { unit: 'a', to: [3, 6], next: 'x' })).toThrow('She can’t pick her.')
  })
  it('Dating, “In step”: a Charge more, and two more in every part, while it’s lit', () => {
    const plain: Rig = { core: 'frame', left: null, right: 'rifle', legs: 'walkers', back: 'med' }, base = a([3, 6])
    const lit = rigged(base, plain, { perks: { dating: true } }), out = rigged(base, plain, { perks: { dating: false } })
    expect([lit.hp, lit.charge, out.hp, out.charge]).toEqual([{ core: 32, left: 14, right: 14, legs: 16 }, 1, HP, 0])
  })
  it('True Love, Resonance: she acts now with full Charge, and everyone in reach joins her', () => {
    const crew = ['c', 'd', 'e'].map((id, i) => rig(id, 'crew', ([[1, 3], [5, 3], [3, 0]] as Tile[])[i]!, { first: 70 + i }))
    const s = start([b([0, 0], { first: 0 }), a([3, 6], { first: 400, perks: { trueLove: true } }), ...crew, x([3, 3], { hp: { ...HP, core: 90, left: 40, right: 40 } })], { orders: 2, bar: 15 })
    const on = play(s, { unit: 'b', to: [0, 0], orders: [{ kind: 'call-her-name', unit: 'a' }] }).state
    expect([on.acting, unitOf(on, 'a').charge, joiners(on, 'a', 'x').length]).toEqual(['a', 3, 3])
    const { state, cues } = take(on, shoot([3, 6]))
    expect(cues.filter((c) => c.kind === 'attack' && c.by === 'join')).toHaveLength(3)
    expect([unitOf(state, 'a').resonant, state.happened]).toEqual([false, [{ kind: 'resonance', by: 'a' }]])
    expect(cantSay(on, { kind: 'call-her-name', unit: 'a' })).not.toBeNull()
    expect(cantSay(start([b([0, 0], { first: 0 }), a([3, 6], { first: 400 }), x([3, 3])], { orders: 2 }), { kind: 'call-her-name', unit: 'a' })).toBe('Her name isn’t yours to call today.')
  })
})

describe('the Captain’s Orders', () => {
  const s = (more: Partial<Mission> = {}, units: UnitSetup[] = []) => start([a([0, 6]), b([6, 6]), x([3, 3], { first: 150 }), ...units], { orders: 2, ...more })
  it('a strike from orbit lands on nine tiles a round later, whoever’s there', () => {
    const asked = play(s({ calls: ['strike-from-orbit'] }), { unit: 'a', to: [0, 6], orders: [{ kind: 'strike-from-orbit', at: [3, 3] }] }).state
    expect([orbitTiles(asked, [3, 3]).length, orbitTiles(asked, [0, 0]).length, asked.orders]).toEqual([9, 4, 1])
    let on = asked
    while (on.time < 100) on = play(on, { unit: on.acting!, to: spot(on, on.acting!) as unknown as Tile }).state
    expect(unitOf(on, 'x').hp.core).toBe(16)
  })
  it('a wall comes down on three clear tiles in a row', () => {
    const at = s({ calls: ['drop-a-wall'] }), wall = (...tiles: Tile[]): Order => ({ kind: 'drop-a-wall', tiles })
    expect(says(at, wall([2, 5], [3, 5], [4, 5])).state.cover.map((c) => c.at)).toEqual([[2, 5], [3, 5], [4, 5]])
    for (const bad of [wall([2, 5], [3, 5]), wall([2, 5], [3, 5], [5, 5]), wall([2, 3], [3, 3], [4, 3]), wall([2, 5], [3, 4], [4, 5])]) expect(cantSay(at, bad)).toBe('It needs three clear tiles in a row.')
  })
  it('somebody kneeling is pulled out, and stands at a quarter by the landing', () => {
    const down = s({ calls: ['pull-her-out'], landing: [[5, 6]] })
    Object.assign(unitOf(down, 'b'), { kneels: true, knelt: 0, x: 3, z: 1 })
    const { state } = says(down, { kind: 'pull-her-out', unit: 'b' })
    expect([spot(state, 'b'), unitOf(state, 'b').kneels, unitOf(state, 'b').hp.core]).toEqual([[5, 6], false, 8])
    expect(cantSay(s({ calls: ['pull-her-out'] }), { kind: 'pull-her-out', unit: 'b' })).toBe('She doesn’t need pulling out.')
  })
  it('needs the room aboard for all but the voice’s own, and there are two', () => {
    expect(cantSay(s(), { kind: 'strike-from-orbit', at: [3, 3] })).toBe('There’s nobody aboard to do that yet.')
    expect(onTerms(MISSIONS['dry-lock']!, { rooms: ['battery', 'med-bay'] }).calls).toEqual(['strike-from-orbit', 'pull-her-out'])
    expect(() => says(s(), ...Array.from({ length: 3 }, (): Order => ({ kind: 'go-now', unit: 'b' })))).toThrow('The Captain has no Orders left.')
    expect(MISSIONS['dry-lock']!.orders).toBe(2)
  })
})

describe('losing costs nothing lasting', () => {
  it('whoever’s down two rounds is lifted out, and nobody can stand in her way any more', () => {
    let s = start([x([3, 0], { first: 0, every: 1000 }), a([3, 3], { first: 10, hp: { ...HP, core: 5 } }), b([0, 6], { first: 20 })])
    s = play(s, { unit: 'x', to: [3, 0], strike: { target: 'a', arm: 'right', part: 'core' } }).state
    expect(unitOf(s, 'a')).toMatchObject({ kneels: true, here: true, knelt: 0 })
    while (s.time < 200) s = play(s, { unit: 'b', to: [0, 6] }).state
    expect(unitOf(s, 'a')).toMatchObject({ kneels: true, here: false })
    expect(s.over).toBeNull()
  })
  it('says who knelt, who was nearest, and who finished it alone', () => {
    const s = start([x([3, 0], { first: 0, every: 1000, hp: { ...HP, core: 5 } }), a([3, 3], { first: 10, hp: { ...HP, core: 5 } }), b([3, 4], { first: 20 })], { goal: { kind: 'hold', unit: 'b', until: 900 } })
    const down = play(s, { unit: 'x', to: [3, 0], strike: { target: 'a', arm: 'right', part: 'core' } }).state
    const won = play(down, { unit: 'b', to: [3, 4], strike: { target: 'x', arm: 'right', part: 'core' } }).state
    expect([won.over, won.happened]).toEqual([{ won: true }, [{ kind: 'knelt', by: 'a', whom: 'b' }, { kind: 'last-standing', by: 'b' }]])
  })
  it('takes the same from her bar won or lost, and more for a name that was called', () => {
    const f = prepare('shift-change', 1), over = (happened: State['happened'], won: boolean): Fight => ({ ...f, state: { ...f.state, happened, over: won ? { won } : { won, why: 'hurt' } } })
    const who = { her: 'h1', blade: 'h2' }
    expect([result(over([], true), who)!.barSpent, result(over([], false), who)!.barSpent]).toEqual([{ h1: 10, h2: 10 }, { h1: 10, h2: 10 }])
    expect(result(over([{ kind: 'resonance', by: 'blade' }], true), who)!.barSpent).toEqual({ h1: 10, h2: 30 })
  })
})

describe('Story, Standard and Hard', () => {
  const LEVELS: Difficulty[] = ['story', 'standard', 'hard'], on = (mission: string, difficulty: Difficulty) => prepare(mission, 7, {}, undefined, undefined, { difficulty })
  it('change who’s there, when it fires, how foes choose and how often you can go back, and nobody’s health', () => {
    const [story, standard, hard] = LEVELS.map((d) => on('dry-lock', d).state.mission) as [Mission, Mission, Mission], foes = (m: Mission) => m.units.filter((u) => u.side === 'foe')
    expect([story.rewinds, standard.rewinds, hard.rewinds]).toEqual([Infinity, 3, 1])
    expect([foes(standard).length - foes(story).length, foes(hard).length - foes(standard).length]).toEqual([2, 2])
    expect([story.counts.map((c) => c.at), standard.counts.map((c) => c.at), hard.counts.map((c) => c.at)]).toEqual([[390], [290], [290, 430]])
    expect([story.temper, standard.temper, hard.temper]).toEqual(['gentle', undefined, 'fierce'])
    for (const m of [story, hard]) for (const u of foes(m)) { const same = foes(standard).find((k) => k.id === u.id); if (same) expect(u.hp).toEqual(same.hp) }
  })
  it('a rewind and a replay stay on the same terms', () => {
    let f = on('dry-lock', 'hard')
    for (let i = 0; i < 3; i += 1) f = step(f, advice(f.state).turn)
    expect(step(f, { rewind: 1 }).state.mission.temper).toBe('fierce')
    expect(replay('dry-lock', 7, f.turns, {}, undefined, undefined, { difficulty: 'hard' }).state).toEqual(f.state)
  })
  it.each(Object.keys(MISSIONS).flatMap((m) => LEVELS.map((d) => [m, d] as const)))('%s on %s is never won by waiting', (mission, difficulty) => {
    let f = on(mission, difficulty)
    while (!f.state.over && f.turns.length < 80) f = step(f, { unit: f.state.acting!, to: spot(f.state, f.state.acting!) as unknown as Tile })
    expect(f.state.over).toMatchObject({ won: false })
  })
})

describe('through the engine’s own contract', () => {
  const party: HeroineId[] = ['soul-1', 'soul-2', 'soul-3', 'soul-4', 'soul-5'], bond = (bar: number) => (her: HeroineId) => viewBond(her, { tier: 'true-love', bar })
  it('reads the bonds it’s given, plays to the end, and hands back a report', () => {
    const battle = battleOf((her) => ({ ranks: { med: 2 }, ...(her === 'soul-1' && { partners: { 'soul-2': { rank: 3 as const, moved: true }, stranger: { rank: 1 as const } }, rig: { core: 'light' as const } }) }))
    let on = battle.prepare(battleOrder(party, 'dry-lock', 7, bond(100)))
    expect(on.who).toEqual(Object.fromEntries(seatsOf('dry-lock').map((seat, i) => [seat, party[i]])))
    expect(on.state.mission.units.find((u) => u.id === 'her')).toMatchObject({ perks: { friend: true, trusted: true, dating: true, trueLove: true }, partners: { blade: 3 }, moved: ['blade'], rig: { core: 'light' } })
    expect(battle.result(on)).toBeNull()
    while (!on.state.over) on = battle.step(on, wayOut(on.state).turn)
    const report = battle.result(on)!
    expect(report).toMatchObject({ encounter: 'dry-lock', won: true, fought: party, barSpent: Object.fromEntries(party.map((her) => [her, 15])) })
    expect(report.freed!.every((id) => sideOf(on.state, id) === 'foe')).toBe(true)
  }, 60_000)
  it('a bar that’s run out is her base, and never below it', () => {
    const setup = (bar: number) => battleOf().prepare(battleOrder(party, 'dry-lock', 7, bond(bar))).state.mission.units.find((u) => u.id === 'med')!
    expect(setup(0).hp).toEqual(MISSIONS['dry-lock']!.units.find((u) => u.id === 'med')!.hp)
    expect([setup(50).perks!.dating, setup(51).perks!.dating, setup(51).hp.core - setup(50).hp.core]).toEqual([false, true, 2])
  })
  it('won’t start with the wrong number of them', () => { expect(() => battleOf().prepare(battleOrder(party.slice(1), 'dry-lock', 7, bond(100)))).toThrow('That takes 5, and 4 are going.') })
})

it('five on the board, always, but for her opening and the fight that teaches the Collar', () => {
  // The canon's `games/cyberpunk/power.md`. Shift change keeps its three to teach with: a chapter's rescue is the cage car, with all five
  // (docs/operations.md).
  expect(Object.keys(MISSIONS).filter((m) => seatsOf(m).length !== 5)).toEqual(['last-lift', 'shift-change'])
})
