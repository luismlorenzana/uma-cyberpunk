// 200 Heroines from one sheet each (docs/rpg/definition.md §9): what each stat and each habit does, and the check that no two are the
// same. Everybody here is invented.
import { describe, expect, it } from 'vitest'
import { begin, CARRY, checkCast, eased, forecast, HABITS, JOB_SKILLS, jobs, PLAIN_STATS, play, prepare, reachable, rigged, SHAPES, STAT_TOTAL, STATS, take, throws, TWISTS, unfit, unitOf, weigh, type BackId, type HabitId, type Mission, type Part, type Rig, type Sheet, type Stat, type State, type Stats, type Tile, type Turn, type UnitSetup } from './index'

const HP: Record<Part, number> = { core: 30, left: 12, right: 12, legs: 14 }
const rig = (id: string, side: 'crew' | 'foe', at: Tile, more: Partial<UnitSetup> = {}): UnitSetup => ({
  id, side, at, face: side === 'crew' ? 'N' : 'S', hp: HP, arms: { left: null, right: 'rifle' }, charge: 0, move: 4, climb: 1, every: 100, first: side === 'crew' ? 0 : 50, reactions: [], ...more,
})
const start = (units: UnitSetup[], more: Partial<Mission> = {}): State => begin({ id: 'test', heights: Array.from({ length: 7 }, () => '0000000'), blocked: [], cover: [], units, counts: [], goal: { kind: 'cancel', count: 'none' }, rewinds: 1, ...more }, 1).state
const a = (habit: HabitId | undefined, at: Tile, more: Partial<UnitSetup> = {}) => rig('a', 'crew', at, { ...(habit && { habit }), ...more })
const x = (at: Tile, more: Partial<UnitSetup> = {}) => rig('x', 'foe', at, more)
const shoot = (to: Tile, part: Part = 'core'): Turn & { strike: NonNullable<Turn['strike']> } => ({ unit: 'a', to, strike: { target: 'x', arm: 'right', part } })
const hit = (s: State, turn: Turn) => take(s, turn).cues.flatMap((c) => (c.kind === 'hit' ? [c.amount] : []))[0]
const far = (s: State, id = 'a') => Math.max(...reachable(s, id).map((p) => p.path.length - 1))
const stats = (more: Partial<Record<Stat, number>>): Stats => ({ ...PLAIN_STATS, ...more })
const sheet = (more: Partial<Sheet> = {}): Sheet => ({ id: 'a', role: 'med', stats: PLAIN_STATS, habit: 'patient', signature: { shape: 'line', twist: 'later' }, party: 'p1', ...more })
const PLAIN: Rig = { core: 'frame', left: null, right: 'rifle', legs: 'walkers', back: 'med' }

describe('the five stats', () => {
  const made = (more: Partial<Record<Stat, number>>, r = PLAIN) => rigged(rig('a', 'crew', [3, 6]), r, { sheet: sheet({ stats: stats(more) }) })
  it('Speed: how soon her turn comes round', () => { expect([1, 3, 5].map((speed) => made({ speed }).every)).toEqual([108, 100, 92]) })
  it('Stamina: how much every part can take', () => { expect([1, 3, 5].map((stamina) => made({ stamina }).hp.core)).toEqual([26, 30, 34]) })
  it('Power: how much she can carry', () => {
    const heavy: Rig = { core: 'plated', left: 'shield', right: 'maul', legs: 'walkers', back: 'med' }
    expect(weigh(heavy).weight).toBe(CARRY + 1)
    expect([3, 4].map((power) => unfit(heavy, { sheet: sheet({ stats: stats({ power }) }) }))).toEqual(['That’s more than she can carry.', null])
  })
  it('Guts: what a Cover costs her, and at the top she lives through one Core break', () => {
    const covers = (guts: number) => { const s = start([x([3, 0], { first: 0 }), rig('b', 'crew', [3, 3], { first: 40 }), rig('a', 'crew', [4, 3], { first: 60, charge: 1, guts, arms: { left: 'shield', right: null }, reactions: ['cover'] })]); return 30 - unitOf(take(s, { unit: 'x', to: [3, 0], strike: { target: 'b', arm: 'right', part: 'core' } }).state, 'a').hp.core }
    expect([1, 3, 5].map(covers)).toEqual([6, 5, 4])
    const s = start([x([3, 0], { first: 0, every: 10 }), rig('a', 'crew', [3, 3], { first: 90, guts: 5, hp: { ...HP, core: 8 } })]), shot: Turn = { unit: 'x', to: [3, 0], strike: { target: 'a', arm: 'right', part: 'core' } }
    const once = play(s, shot).state
    expect([unitOf(once, 'a').hp.core, unitOf(once, 'a').kneels]).toEqual([1, false])
    expect(unitOf(play(once, shot).state, 'a').kneels).toBe(true)
  })
  it('Wit: how far her hacks reach, and at the top she starts with two Charge', () => {
    const jams = (wit: number, z: number) => jobs(start([rig('a', 'crew', [3, 6], { back: 'deck', wit }), x([3, z], { charge: 1 })]), 'a').length
    expect([jams(3, 2), jams(3, 1), jams(4, 1), jams(2, 2)]).toEqual([1, 0, 1, 0])
    expect([made({ wit: 5 }).charge, made({ wit: 4 }).charge]).toEqual([2, 0])
  })
})

it('somebody who can’t carry what a seat comes in gets the nearest thing she can', () => {
  const weak = { sheet: sheet({ stats: stats({ power: 1, speed: 5 }) }) }, heavy: Rig = { core: 'plated', left: 'shield', right: 'machine-gun', legs: 'anchors', back: 'bulwark' }
  expect([unfit(heavy, weak), eased(heavy, weak), eased(PLAIN, weak)]).toEqual(['That’s more than she can carry.', { ...heavy, core: 'light', legs: 'walkers' }, PLAIN])
})

describe('habits: moving', () => {
  it('goes one further on her first turn', () => {
    const s = start([a('first-off', [0, 6]), x([6, 0], { first: 900 })])
    expect([far(s), far(play(s, { unit: 'a', to: [0, 6] }).state)]).toEqual([5, 4])
  })
  it('goes one further starting beside a crewmate', () => {
    const s = (at: Tile) => far(start([a('from-a-friend', [0, 6]), rig('b', 'crew', at, { first: 90 }), x([6, 0])]))
    expect([s([1, 6]), s([3, 6])]).toEqual([5, 4])
  })
  it('climbs one level more', () => { expect(rigged(rig('a', 'crew', [0, 0]), PLAIN, { sheet: sheet({ habit: 'climber' }) }).climb).toBe(2) })
  it('goes two further under half her Core', () => {
    const s = start([a('cornered', [0, 6]), x([6, 0])]), hurt = structuredClone(s)
    unitOf(hurt, 'a').hp.core = 14
    expect([far(s), far(hurt)]).toEqual([4, 6])
  })
})

describe('habits: hitting', () => {
  it('hits harder from above', () => {
    const s = (habit?: HabitId) => hit(start([a(habit, [3, 6]), x([3, 3])], { heights: [...Array(6).fill('0000000'), '1111111'] }), shoot([3, 6]))
    expect([s('looks-down'), s()]).toEqual([13, 12])
  })
  it('hits harder at somebody who hasn’t moved', () => {
    const s = start([a('catches-still', [3, 6], { every: 60 }), x([3, 3], { first: 10 })])
    expect(hit(s, shoot([3, 6]))).toBe(12)
    const walked = play(play(s, { unit: 'a', to: [3, 6] }).state, { unit: 'x', to: [3, 2], face: 'S' }).state
    expect(hit(walked, shoot([3, 6]))).toBe(10)
  })
  it('hits harder for each crewmate beside her target', () => {
    expect(hit(start([a('in-company', [3, 6]), rig('b', 'crew', [2, 3], { first: 80 }), rig('c', 'crew', [4, 3], { first: 81 }), x([3, 3])]), shoot([3, 6]))).toBe(12)
  })
  it('hits an unhurt part harder', () => {
    const s = start([a('first-mark', [3, 6]), x([3, 3])]), hurt = structuredClone(s)
    unitOf(hurt, 'x').hp.core = 29
    expect([hit(s, shoot([3, 6])), hit(hurt, shoot([3, 6]))]).toEqual([12, 10])
  })
})

describe('habits: holding', () => {
  const shield = { left: 'shield', right: 'rifle' } as const, shot: Turn = { unit: 'x', to: [3, 0], strike: { target: 'b', arm: 'right', part: 'core' } }
  it('Covers once for nothing', () => {
    const s = start([x([3, 0], { first: 0, every: 10 }), rig('b', 'crew', [3, 3], { first: 90 }), a('one-for-free', [4, 3], { first: 95, arms: shield, reactions: ['cover'] })])
    const once = play(s, shot).state
    expect([unitOf(once, 'a').hp.core, unitOf(play(once, shot).state, 'b').hp.core]).toEqual([25, 20])
  })
  it('answers from behind as well', () => {
    const s = (habit?: HabitId) => start([x([3, 5], { first: 0 }), a(habit, [3, 3], { first: 60, charge: 1, reactions: ['counter'], arms: { left: null, right: 'machine-gun' } })])
    const back = (habit?: HabitId) => take(s(habit), { unit: 'x', to: [3, 5], strike: { target: 'a', arm: 'right', part: 'core' } }).cues.some((c) => c.kind === 'attack' && c.by === 'counter')
    expect([back('eyes-behind'), back()]).toEqual([true, false])
  })
  it('starts with one more Charge', () => { expect(rigged(rig('a', 'crew', [0, 0], { charge: 1 }), PLAIN, { sheet: sheet({ habit: 'comes-ready' }) }).charge).toBe(2) })
  it('keeps her Charge when a part breaks', () => {
    const s = (habit?: HabitId) => unitOf(take(start([x([3, 0], { first: 0 }), a(habit, [3, 3], { first: 60, charge: 2, hp: { ...HP, legs: 5 } })]), { unit: 'x', to: [3, 0], strike: { target: 'a', arm: 'right', part: 'legs' } }).state, 'a').charge
    expect([s('holds-on'), s()]).toEqual([2, 0])
  })
})

describe('habits: timing', () => {
  it('comes back even sooner from a wait', () => {
    const s = (habit?: HabitId) => unitOf(take(start([a(habit, [3, 6]), x([0, 0])]), { unit: 'a', to: [3, 6] }).state, 'a').next
    expect([s('patient'), s()]).toEqual([60, 75])
  })
  it('acts sooner after a break', () => {
    const s = (legs: number) => unitOf(take(start([a('on-a-roll', [3, 6]), x([3, 3], { hp: { ...HP, legs } })]), shoot([3, 6], 'legs')).state, 'a').next
    expect([s(5), s(14)]).toEqual([80, 100])
  })
  it('acts first in round one, whoever else is ready', () => {
    const quick = rigged(rig('a', 'crew', [3, 6], { first: 40 }), PLAIN, { sheet: sheet({ habit: 'first-in' }) })
    expect(start([rig('b', 'crew', [0, 6]), quick, x([0, 0], { first: 0 })]).acting).toBe('a')
  })
  it('goes next when her partner kneels', () => {
    const s = (partner: string) => play(start([x([3, 0], { first: 0 }), rig('y', 'foe', [6, 0], { first: 10 }), rig('b', 'crew', [3, 3], { first: 70, hp: { ...HP, core: 5 } }), a('for-her-partner', [0, 6], { first: 80, partners: { [partner]: 1 } })]), { unit: 'x', to: [3, 0], strike: { target: 'b', arm: 'right', part: 'core' } }).state.acting
    expect([s('b'), s('nobody')]).toEqual(['a', 'y'])
  })
})

describe('habits: ground', () => {
  it('fire doesn’t touch her', () => {
    const s = (habit?: HabitId) => unitOf(take(start([a(habit, [3, 6]), x([0, 0])], { floor: { lies: { fire: [[3, 6]] } } }), { unit: 'a', to: [3, 6] }).state, 'a').hp.legs
    expect([s('fireproof'), s()]).toEqual([14, 8])
  })
  it('shoots through smoke', () => {
    const s = (habit?: HabitId) => hit(start([a(habit, [3, 6]), x([3, 3])], { floor: { lies: { smoke: [[3, 4]] } } }), shoot([3, 6]))
    expect([s('sees-through'), s()]).toEqual([10, 5])
  })
  it('live floors charge her', () => {
    const s = take(start([a('live-wire', [3, 6]), x([0, 0])], { floor: { cables: [[3, 5]] } }), { unit: 'a', to: [3, 5] }).state
    expect([unitOf(s, 'a').hp.core, unitOf(s, 'a').charge]).toEqual([30, 3])
  })
  it('doors and lifts cost her nothing', () => {
    const s = (does: 'door' | 'dark') => { const from = start([a('knows-the-door', [3, 6]), x([0, 0])], { switches: [{ id: 'k', at: [2, 6], cost: 1, does, tiles: [] }] }); return unitOf(take(from, { unit: 'a', to: [3, 6], use: 'k' }).state, 'a').charge }
    expect([s('door'), s('dark')]).toEqual([1, 0])
    const broke = start([a('knows-the-door', [3, 6]), x([0, 0])], { switches: [{ id: 'k', at: [2, 6], cost: 1, does: 'door', tiles: [] }] })
    unitOf(broke, 'a').charge = 0
    expect(throws(broke, 'a').length).toBeGreaterThan(0)
  })
})

// --- all two hundred ------------------------------------------------------------------------------------------------------------
const ROLES = Object.keys(JOB_SKILLS) as BackId[], EVERY = Object.values(HABITS).flat() as HabitId[]
/** 200 invented women: forty parties, one of each role in each, five shapes in a party, and nobody dealt the same hand twice. */
const cast = (): Sheet[] => Array.from({ length: 200 }, (_, i) => {
  const party = Math.floor(i / 5), seat = i % 5, high = STATS[(i + party) % 5]!, low = STATS[(i + party + 1 + (party % 4)) % 5]!, by = 1 + (Math.floor(i / 7) % 2)
  return { id: `soul-${i}`, role: ROLES[seat]!, stats: stats({ [high]: 3 + by, [low]: 3 - by }), habit: EVERY[(seat + party) % 20]!, signature: { shape: SHAPES[(seat * 2 + party) % 10]!, twist: TWISTS[(party * 3 + seat + Math.floor(party / 10)) % 10]! }, party: `party-${party}`, sister: `party-${party ^ 1}` }
})

describe('the check over all 200', () => {
  const says = (change: (all: Sheet[]) => void) => { const all = cast(); change(all); return checkCast(all).map((p) => `${p.id}: ${p.says}`) }
  it('has nothing to say about a cast that’s all different', () => { expect(checkCast(cast())).toEqual([]) })
  it('catches two with the same signature and habit', () => { expect(says((c) => { c[7] = { ...c[7]!, signature: c[60]!.signature, habit: c[60]!.habit } }).some((l) => l.includes('same signature and habit'))).toBe(true) })
  it('catches two in a party with the same shape', () => { expect(says((c) => { c[1] = { ...c[1]!, signature: { ...c[1]!.signature, shape: c[0]!.signature.shape } } })).toContain('party-0: two of them have signatures of the same shape') })
  it('catches stats that don’t add up, don’t stand out, or aren’t stats', () => {
    expect(says((c) => { c[0] = { ...c[0]!, stats: stats({ wit: 5 }) } })).toContain(`soul-0: her stats don't add up to ${STAT_TOTAL}`)
    expect(says((c) => { c[0] = { ...c[0]!, stats: PLAIN_STATS } })).toContain('soul-0: she needs one stat above the rest and one below them')
    expect(says((c) => { c[0] = { ...c[0]!, stats: stats({ wit: 6, guts: 0 }) } })).toContain("soul-0: her stats aren't all from 1 to 5")
  })
  it('catches a role with too many in it, a party that isn’t five, a stranger’s habit and a second sheet', () => {
    expect(says((c) => { c[0] = { ...c[0]!, role: 'med' } })).toEqual(expect.arrayContaining(['bulwark: there are 39 of them, not a fifth of everybody', 'med: there are 41 of them, not a fifth of everybody']))
    expect(says((c) => { c[0] = { ...c[0]!, party: 'party-1' } })).toEqual(expect.arrayContaining(['party-0: there are 4 in it, not five', 'party-1: there are 6 in it, not five']))
    expect(says((c) => { c[0] = { ...c[0]!, habit: 'sings' as HabitId } })).toContain('soul-0: there\'s no habit called "sings"')
    expect(says((c) => { c[0] = { ...c[0]!, id: 'soul-9' } })).toContain('soul-9: she has more than one sheet')
  })
  it('deals every habit, shape and twist to somebody', () => {
    const all = cast()
    expect([new Set(all.map((h) => h.habit)).size, new Set(all.map((h) => h.signature.shape)).size, new Set(all.map((h) => h.signature.twist)).size]).toEqual([20, 10, 10])
  })
})

it('any five of them can walk into a mission and fight it', () => {
  const seats = ['her', 'blade', 'gun', 'net', 'med'], all = cast()
  for (let i = 0; i < all.length; i += 5) {
    const f = prepare('dry-lock', i, {}, undefined, Object.fromEntries(seats.map((id, n) => [id, { sheet: all[i + n]!, ranks: { [all[i + n]!.role]: 1 } }])))
    for (const [n, id] of seats.entries()) expect(f.state.mission.units.find((u) => u.id === id)).toMatchObject({ habit: all[i + n]!.habit, signature: all[i + n]!.signature })
    expect(f.state.acting).not.toBeNull()
  }
})
it('the forecast tells her habit’s share like any other', () => {
  expect(forecast(start([a('first-mark', [3, 6]), x([3, 3])]), shoot([3, 6])).parts).toEqual([{ part: 'core', was: 30, now: 18, dull: false }])
})
