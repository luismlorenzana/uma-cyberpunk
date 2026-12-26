// What she's learned (docs/rpg/definition.md §10): one test a skill at least, then the Chip, the ranks and the crew's level.
import { describe, expect, it } from 'vitest'
import { ACT_FLOOR, afterwards, begin, calls, CREW_MOST, crewHas, crewLevel, dropIns, forecast, GAINS, JOB_SKILLS, jobCost, jobOf, jobs, jobsOf, knows, play, practised, RANK_AT, ranksOf, reachable, rigged, shielded, sideOf, sideOn, skillsIn, strikes, take, throws, unfit, unitOf, upcoming, weaponOf, weigh, type ArmId, type Job, type Mission, type Part, type Rank, type Rig, type Skill, type SkillId, type State, type Tile, type Turn, type UnitSetup } from './index'

const HP: Record<Part, number> = { core: 30, left: 12, right: 12, legs: 14 }
const rig = (id: string, side: 'crew' | 'foe', at: Tile, more: Partial<UnitSetup> = {}): UnitSetup => ({
  id, side, at, face: side === 'crew' ? 'N' : 'S', hp: HP, arms: { left: null, right: 'rifle' }, charge: 0, move: 4, climb: 1, every: 100, first: side === 'crew' ? 0 : 50, reactions: [], ...more,
})
const arms = (right: ArmId | null, left: ArmId | null = null) => ({ left, right })
const board = (units: UnitSetup[], more: Partial<Mission> = {}): Mission => ({
  id: 'test', heights: Array.from({ length: 7 }, () => '0000000'), blocked: [], cover: [], units, counts: [], goal: { kind: 'cancel', count: 'none' }, rewinds: 1, ...more,
})
const start = (units: UnitSetup[], more: Partial<Mission> = {}): State => begin(board(units, more), 1).state
/** Her, with nothing learned but those. */
const a = (skills: Skill[], at: Tile, more: Partial<UnitSetup> = {}) => rig('a', 'crew', at, { skills, ...more })
const x = (at: Tile, more: Partial<UnitSetup> = {}) => rig('x', 'foe', at, more)
const hits = (s: State, turn: Turn) => take(s, turn).cues.flatMap((c) => (c.kind === 'hit' ? [[c.by, c.target, c.part, c.amount]] : []))
const spot = (s: State, id: string) => [unitOf(s, id).x, unitOf(s, id).z]
const shoot = (to: Tile, part?: Part, more: Partial<Turn> = {}, strike: Partial<NonNullable<Turn['strike']>> = {}): Turn => ({ unit: 'a', to, strike: { target: 'x', arm: 'right', ...(part && { part }), ...strike }, ...more })
const does = (to: Tile, job: Job, more: Partial<Turn> = {}): Turn => ({ unit: 'a', to, job, ...more })

describe('Bulwark', () => {
  const struck = (skills: Skill[], at: Tile, more: Partial<UnitSetup> = {}) => take(start([x([3, 0], { first: 0 }), rig('b', 'crew', [3, 3], { first: 40, hp: { ...HP, core: 9 } }), a(skills, at, { first: 60, charge: 1, arms: arms('rifle', 'shield'), reactions: ['cover'], ...more })]), { unit: 'x', to: [3, 0], strike: { target: 'b', arm: 'right', part: 'core' } }).state
  it('1. puts up a wall', () => { expect(jobs(start([a(['wall'], [3, 6], { charge: 1 }), x([0, 0])]), 'a').every((j) => j.kind === 'wall')).toBe(true) })
  it('2. Covers from two tiles away', () => {
    expect(unitOf(struck(['far-cover'], [5, 3]), 'b').hp.core).toBe(9)
    expect(unitOf(struck([], [5, 3]), 'b').kneels).toBe(true)
    // Only for a blow that would break something: this one wouldn't.
    const light = start([x([3, 0], { first: 0 }), rig('b', 'crew', [3, 3], { first: 40 }), a(['far-cover'], [5, 3], { first: 60, charge: 1, arms: arms('rifle', 'shield'), reactions: ['cover'] })])
    expect(unitOf(take(light, { unit: 'x', to: [3, 0], strike: { target: 'b', arm: 'right', part: 'core' } }).state, 'b').hp.core).toBe(20)
  })
  it('3. a Bash shoves one tile, and hers costs nothing', () => {
    const s = (skills: Skill[]) => start([a(skills, [3, 4], { arms: arms('rifle', 'shield') }), x([3, 3])])
    const bash: Job = { kind: 'bash', unit: 'x' }
    expect([jobCost(s(['bash']), 'a', bash), jobCost(s(['bash', 'free-bash']), 'a', bash)]).toEqual([1, 0])
    const { state } = take(s(['bash', 'free-bash']), does([3, 4], bash))
    expect([spot(state, 'x'), unitOf(state, 'a').charge]).toEqual([[3, 2], 1])
    // Not with the arm gone.
    const broken = s(['bash', 'free-bash'])
    unitOf(broken, 'a').hp.left = 0
    expect(jobs(broken, 'a')).toEqual([])
  })
  it('4. hasn’t a side to be hit from while she stays where she is', () => {
    const s = start([a(['unflanked'], [3, 3], { first: 60, arms: arms('rifle', 'shield') }), rig('x', 'foe', [5, 3], { first: 0 })])
    expect([sideOn(s, unitOf(s, 'a'), [5, 3]), sideOn(s, unitOf(s, 'a'), [3, 5]), shielded(s, unitOf(s, 'a'), sideOn(s, unitOf(s, 'a'), [5, 3]))]).toEqual(['front', 'back', true])
    const walked = play(start([a(['unflanked'], [3, 4]), x([5, 3])]), { unit: 'a', to: [3, 3], face: 'N' }).state
    expect(sideOn(walked, unitOf(walked, 'a'), [5, 3])).toBe('right')
  })
  it('5. “Not today”: takes the blow that would have broken a crewmate, once', () => {
    const s = struck(['not-today'], [4, 4], { reactions: [] })
    expect([unitOf(s, 'b').hp.core, unitOf(s, 'b').kneels, unitOf(s, 'a').hp.core, unitOf(s, 'a').once]).toEqual([9, false, 20, ['not-today']])
    expect(s.happened).toEqual([{ kind: 'covered', by: 'a', whom: 'b' }])
    expect(unitOf(struck(['not-today'], [6, 6], { reactions: [] }), 'b').kneels).toBe(false)
    expect(unitOf(struck([], [4, 4], { reactions: [] }), 'b').kneels).toBe(true)
  })
})

describe('Thruster', () => {
  it('1. goes over anything, and never comes down on it', () => {
    const wall = { blocked: [[0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4]] as Tile[] }
    const over = (skills: Skill[]) => reachable(start([a(skills, [3, 6]), x([0, 0])], wall), 'a').map((p) => p.to[1])
    expect([Math.min(...over(['jump'])), over(['jump']).includes(4), Math.min(...over([]))]).toEqual([2, false, 5])
  })
  it('2. isn’t stopped by whoever she walks past', () => {
    const past = (skills: Skill[]) => reachable(start([a(skills, [2, 6], { move: 5 }), x([3, 4])]), 'a').some((p) => p.to.join() === '2,1')
    expect([past(['slip']), past([])]).toEqual([true, false])
  })
  it('3. hits a quarter harder for each level she drops', () => {
    const s = (skills: Skill[]) => start([a(skills, [3, 6], { climb: 3, arms: arms('blade') }), x([3, 3])], { heights: [...Array(5).fill('0000000'), '0000000', '2222222'] })
    expect(hits(s(['plunge']), shoot([3, 4], 'core'))).toEqual([['strike', 'x', 'core', 21]])
    expect(hits(s([]), shoot([3, 4], 'core'))).toEqual([['strike', 'x', 'core', 14]])
  })
  it('4. moves two more after a break, and not without one', () => {
    const s = (legs: number) => start([a(['after-break'], [3, 4], { arms: arms('maul') }), x([3, 3], { hp: { ...HP, legs } })])
    const turn = shoot([3, 4], 'legs')
    expect(afterwards(s(5), turn).map((p) => p.to.join())).toContain('3,6')
    expect(spot(take(s(5), { ...turn, then: [3, 6] }).state, 'a')).toEqual([3, 6])
    expect(afterwards(s(14), turn)).toEqual([])
    expect(() => take(s(14), { ...turn, then: [3, 6] })).toThrow('She can’t go on from there.')
  })
  it('5. comes down behind somebody for a Charge, and strikes', () => {
    const s = start([a(['drop-in'], [3, 6], { charge: 0, arms: arms('blade') }), x([3, 2])]), turn = shoot([3, 1], 'core', { drop: 'x' })
    expect(dropIns(s, 'a')).toMatchObject([{ to: [3, 1], drop: 'x', from: 'back', parts: ['core', 'legs'] }])
    const { state, cues } = take(s, turn)
    expect([hits(s, turn), unitOf(state, 'a').charge]).toEqual([[['strike', 'x', 'core', 21]], 0])
    expect(cues).toContainEqual({ kind: 'move', unit: 'a', path: [[3, 6], [3, 1]], leap: true })
    expect(() => take(start([a(['drop-in'], [3, 6]), x([3, 0])]), shoot([3, 1], 'core', { drop: 'x' }))).toThrow('She can’t land there.')
    expect(dropIns(start([a(['drop-in'], [3, 6]), x([3, 2])], { floor: { lies: { smoke: [[3, 2]] } } }), 'a')).toEqual([])
  })
})

describe('Launcher', () => {
  it('1. watches what’s in front of her, and hits the first to walk into it', () => {
    const s = start([a(['watch'], [3, 6]), x([0, 3], { first: 50 }), rig('y', 'foe', [6, 3], { first: 60 })])
    const on = play(s, does([3, 6], { kind: 'watch', face: 'N' })).state
    const { state, cues } = take(on, { unit: 'x', to: [3, 3] })
    expect(cues.filter((c) => c.kind === 'hit').map((c) => [c.kind === 'hit' && c.by, c.kind === 'hit' && c.amount])).toEqual([['watch', 12]])
    expect(cues.filter((c) => c.kind === 'move')).toHaveLength(2)
    expect([unitOf(state, 'a').watching, spot(state, 'x')]).toEqual([null, [3, 3]])
    // It stops her there if it puts her down, and it's over by the watcher's next turn.
    const weak = structuredClone(on)
    Object.assign(unitOf(weak, 'x').hp, { core: 5, left: 0, right: 0 })
    const down = take(weak, { unit: 'x', to: [3, 3] }).state
    expect([unitOf(down, 'x').kneels, spot(down, 'x')]).toEqual([true, [2, 3]])
    let later = on
    while (later.acting !== 'a') later = play(later, { unit: later.acting!, to: later.acting === 'x' ? [0, 3] : [6, 3] }).state
    expect(unitOf(later, 'a').watching).toBeNull()
  })
  it('1. and whoever loses the arm she was going to strike with, or the Charge, has only walked', () => {
    // From her gun side, on a gun arm with next to nothing left.
    const thin = { hp: { ...HP, right: 1 } }, walked = (turn: Turn, more: Partial<UnitSetup>) => {
      const s = start([a(['watch'], [3, 6], { arms: arms('machine-gun') }), rig('b', 'crew', [3, 0], { first: 90 }), x([0, 3], { first: 50, charge: 1, ...thin, ...more })])
      return take(play(s, does([3, 6], { kind: 'watch', face: 'N' })).state, turn)
    }
    const { state, cues } = walked({ unit: 'x', to: [3, 3], strike: { target: 'b', arm: 'right' } }, {})
    expect(cues.some((c) => c.kind === 'break' && c.target === 'x' && c.part === 'right')).toBe(true)
    expect([cues.some((c) => c.kind === 'attack' && c.by === 'strike'), spot(state, 'x'), unitOf(state, 'b').hp]).toEqual([false, [3, 3], HP])
    const spilled = walked({ unit: 'x', to: [3, 3], job: { kind: 'wall', at: [3, 2] } }, { skills: ['wall'] })
    expect([spilled.cues.some((c) => c.kind === 'job'), unitOf(spilled.state, 'x').charge]).toEqual([false, 0])
  })
  it('2. reaches a tile further if she hasn’t moved', () => {
    const s = start([a(['steady-aim'], [3, 6]), x([3, 1])])
    expect(strikes(s, 'a').filter((o) => o.to.join() === '3,6')).toHaveLength(1)
    expect([weaponOf(s, 'a', 'right', [3, 6])!.range[1], weaponOf(s, 'a', 'right', [2, 6])!.range[1]]).toEqual([5, 4])
  })
  it('3. her rifle goes through to the next', () => {
    const s = (skills: Skill[]) => start([a(skills, [3, 6]), x([3, 3]), rig('y', 'foe', [3, 2])])
    expect(hits(s(['through']), shoot([3, 6], 'core')).map((h) => h[1])).toEqual(['x', 'y'])
    expect(hits(s([]), shoot([3, 6], 'core')).map((h) => h[1])).toEqual(['x'])
    expect(forecast(s(['through']), shoot([3, 6], 'core') as never).others.map((o) => o.unit)).toEqual(['y'])
  })
  it('4. gets more from height', () => {
    const s = (skills: Skill[]) => start([a(skills, [3, 6]), x([3, 3])], { heights: [...Array(6).fill('0000000'), '2222222'] })
    expect([hits(s(['high-ground']), shoot([3, 6], 'core'))[0]![3], hits(s([]), shoot([3, 6], 'core'))[0]![3]]).toEqual([18, 15])
  })
  it('5. calls it: any part, from any side, for a Charge', () => {
    const s = start([a(['call-it'], [3, 0]), x([3, 3], { arms: arms('cannon') })])
    expect(() => take(s, shoot([3, 0], 'right'))).toThrow('That part can’t be hit from there.')
    expect(calls(s, 'a').find((o) => o.to.join() === '3,0')!.parts).toEqual(['core', 'left', 'right', 'legs'])
    const { state } = take(s, shoot([3, 0], 'right', {}, { called: true }))
    expect([unitOf(state, 'x').hp.right, unitOf(state, 'a').charge]).toEqual([0, 0])
    expect(() => take(start([a([], [3, 0]), x([3, 3])]), shoot([3, 0], 'right', {}, { called: true }))).toThrow('She can’t call it with that.')
  })
})

describe('Deck', () => {
  const far: Tile = [3, 2]
  it('1. jams, and throws a switch, from where she is', () => {
    const s = start([a(['jam'], [3, 6]), x(far, { charge: 2 })], { switches: [{ id: 'k', at: [0, 5], cost: 1, does: 'dark' }] })
    expect(jobs(s, 'a')).toEqual([{ kind: 'jam', unit: 'x' }])
    expect(throws(s, 'a').some((o) => o.to.join() === '3,6')).toBe(true)
  })
  it('2. locks an arm until its owner’s next turn: no shield, no answer, and no big attack', () => {
    const s = start([a(['lock'], [3, 6], { charge: 1 }), x([3, 3], { first: 50, charge: 2, arms: arms('rifle', 'shield'), reactions: ['counter'] }), rig('b', 'crew', [3, 5], { first: 10 })], { counts: [{ id: 'c', unit: 'x', part: 'right', at: 30, tiles: [] }] })
    const no = play(s, does([3, 6], { kind: 'lock', unit: 'x', arm: 'left' })).state
    expect(shielded(no, unitOf(no, 'x'), 'front')).toBe(false)
    const quiet = play(s, does([3, 6], { kind: 'lock', unit: 'x', arm: 'right' })).state
    expect(forecast(quiet, { unit: 'b', to: [3, 5], strike: { target: 'x', arm: 'right', part: 'core' } }).answer).toBeNull()
    // It was due at 30. Now it waits until she's had her turn.
    const next = play(quiet, { unit: 'b', to: [3, 5] }).state
    expect([next.acting, next.counts, unitOf(next, 'x').locked]).toEqual(['x', [{ id: 'c', at: 51 }], null])
  })
  it('2. costs more for somebody who matters, and a Queen’s arm can’t be locked', () => {
    const cost = (tier?: UnitSetup['tier']) => jobCost(start([a(['lock'], [3, 6]), x([3, 3], { ...(tier && { tier }) })]), 'a', { kind: 'lock', unit: 'x', arm: 'right' })
    expect([cost(), cost('lieutenant'), cost('herald'), cost('queen')]).toEqual([1, 2, 3, Infinity])
  })
  it('3. takes a machine over for its next turn, and a turret for good', () => {
    const s = start([a(['take-over'], [3, 6], { charge: 1 }), x([3, 3], { machine: true }), rig('t', 'foe', [5, 4], { machine: true, move: 0, first: 60 }), rig('y', 'foe', [0, 0], { first: 400 })])
    expect(jobs(s, 'a').map((j) => 'unit' in j && j.unit)).toEqual(['x', 't'])
    let on = play(s, does([3, 6], { kind: 'take-over', unit: 'x' })).state
    expect([on.acting, sideOf(on, 'x'), strikes(on, 'x').some((o) => o.target === 'y')]).toEqual(['x', 'crew', true])
    on = play(on, { unit: 'x', to: [3, 2] }).state
    expect(sideOf(on, 'x')).toBe('foe')
    const turret = play(play(s, does([3, 6], { kind: 'take-over', unit: 't' })).state, { unit: 'x', to: [3, 3] }).state
    expect([turret.acting, sideOf(play(turret, { unit: 't', to: [5, 4] }).state, 't')]).toEqual(['t', 'crew'])
    // Nobody can be taken over: only what nobody's in.
    expect(jobs(start([a(['take-over'], [3, 6], { charge: 1 }), x([3, 3])]), 'a')).toEqual([])
  })
  it('3. a borrowed machine doesn’t win it for you, or lose it', () => {
    const s = start([a(['take-over'], [3, 6], { charge: 1 }), x([3, 3], { machine: true })], { goal: { kind: 'hold', unit: 'a', until: 900 } })
    expect(play(s, does([3, 6], { kind: 'take-over', unit: 'x' })).state.over).toBeNull()
  })
  it('4. reaches two tiles further', () => {
    const s = (skills: Skill[]) => start([a(skills, [3, 6]), x([3, 0], { charge: 1 })])
    expect([jobs(s(['jam', 'far-hands']), 'a').length, jobs(s(['jam']), 'a').length]).toEqual([1, 0])
  })
  it('5. blacks them out: no foe answers for a round', () => {
    const s = start([a(['blackout'], [0, 6], { charge: 1 }), x([3, 3], { charge: 2, first: 150, reactions: ['counter'] }), rig('b', 'crew', [3, 5], { first: 10, every: 60 })])
    const strike: Turn & { strike: NonNullable<Turn['strike']> } = { unit: 'b', to: [3, 5], strike: { target: 'x', arm: 'right', part: 'core' } }
    const dark = play(s, does([0, 6], { kind: 'blackout' })).state
    expect([forecast(dark, strike).answer, unitOf(dark, 'a').charge]).toEqual([null, 0])
    expect(forecast(play(s, { unit: 'a', to: [0, 6] }).state, strike).answer).not.toBeNull()
    expect(jobs({ ...dark, acting: 'a' }, 'a')).toEqual([])
  })
})

describe('Med', () => {
  const hurt = (skills: Skill[], more: Partial<UnitSetup> = {}) => { const s = start([a(skills, [3, 6], { charge: 2, ...more }), rig('b', 'crew', [3, 5], { first: 20 }), x([0, 0], { first: 90 })]); Object.assign(unitOf(s, 'b').hp, { right: 0, core: 20 }); return s }
  const mends = does([3, 6], { kind: 'mend', unit: 'b', part: 'right' })
  it('1 and 2. mends a part, and stands somebody up', () => {
    expect(unitOf(take(hurt(['mend']), mends).state, 'b').hp.right).toBe(10)
    expect([jobsOf(hurt(['mend']), 'a'), jobsOf(hurt(['mend', 'raise']), 'a')]).toEqual([['mend'], ['mend', 'raise']])
  })
  it('3. moves two after a Mend', () => {
    expect(spot(take(hurt(['mend', 'after-mend']), { ...mends, then: [4, 5] }).state, 'a')).toEqual([4, 5])
    expect(() => take(hurt(['mend']), { ...mends, then: [4, 5] })).toThrow('She can’t go on from there.')
  })
  it('4. gives a Charge to whoever she’s seen to', () => {
    expect([unitOf(take(hurt(['mend', 'gives-charge']), mends).state, 'b').charge, unitOf(take(hurt(['mend']), mends).state, 'b').charge]).toEqual([1, 0])
  })
  it('5. mends the worst part of whoever ends beside her', () => {
    const on = play(hurt(['field-bay']), { unit: 'a', to: [3, 6] }).state
    expect(unitOf(take(on, { unit: 'b', to: [3, 5] }).state, 'b').hp.right).toBe(5)
    expect(unitOf(take(on, { unit: 'b', to: [3, 3] }).state, 'b').hp.right).toBe(0)
  })
})

describe('what she can do in a rig', () => {
  const plain: Rig = { core: 'frame', left: null, right: 'rifle', legs: 'walkers', back: 'deck' }, base = rig('a', 'crew', [3, 6])
  it('is her job as far as she’s got in it, and one more in the Chip', () => {
    expect(skillsIn(plain, { deck: 2, med: 1 })).toEqual(['jam', 'lock'])
    expect(skillsIn({ ...plain, chip: 'mend' }, { deck: 2, med: 1 })).toEqual(['jam', 'lock', 'mend'])
    expect(skillsIn({ ...plain, left: 'shield' }, { deck: 1 })).toEqual(['jam', 'bash'])
    expect(rigged(base, { ...plain, chip: 'mend' }, { ranks: { deck: 1, med: 1 } }).skills).toEqual(['jam', 'mend'])
  })
  it('a Chip holds only what she’s learned', () => {
    expect([unfit({ ...plain, chip: 'raise' }, { ranks: { med: 1 } }), unfit({ ...plain, chip: 'raise' }, { ranks: { med: 2 } })]).toEqual(['She hasn’t learned that yet.', null])
  })
  it('every skill is in one job, at one rank', () => {
    const all = Object.values(JOB_SKILLS).flat() as SkillId[]
    expect([all.length, new Set(all).size]).toEqual([25, 25])
    for (const skill of all) { const job = jobOf(skill), rank = ((JOB_SKILLS[job] as readonly string[]).indexOf(skill) + 1) as Rank; expect([knows({ [job]: rank }, skill), knows({ [job]: (rank - 1) as Rank }, skill)]).toEqual([true, false]) }
  })
})

describe('growing (§10)', () => {
  it('a crew level is mostly room, and the last one is twenty', () => {
    expect([crewLevel(0), crewLevel(7), crewLevel(400)]).toEqual([1, 8, CREW_MOST])
    expect([crewHas(1), crewHas(CREW_MOST)]).toEqual([{ landing: 0, shelf: 0, carry: 0, health: 0 }, { landing: 8, shelf: 5, carry: 4, health: 2 }])
    expect(GAINS).toHaveLength(CREW_MOST - 1)
  })
  it('gives her more to carry, and a little health, in any rig', () => {
    const heavy: Rig = { core: 'plated', left: 'shield', right: 'maul', legs: 'walkers', back: 'bulwark' }
    expect([weigh(heavy).over, weigh(heavy, { level: CREW_MOST }).over]).toEqual([true, false])
    expect(rigged(rig('a', 'crew', [0, 0]), { core: 'frame', left: null, right: 'rifle', legs: 'walkers', back: 'med' }, { level: CREW_MOST }).hp).toEqual({ core: 32, left: 14, right: 14, legs: 16 })
  })
  it('a job is learned by going, faster in her own, and half as fast aboard', () => {
    expect(practised(practised(practised({}, 'med', 'deck', true), 'med', 'deck', false), 'deck', 'deck', true)).toEqual({ med: 1.5, deck: 1.5 })
    expect(ranksOf({ med: RANK_AT[2]!, deck: RANK_AT[4]! }, 1)).toEqual({ bulwark: 1, thruster: 1, launcher: 1, deck: 5, med: 3 })
  })
  it('somebody met late starts where the others are', () => { expect(Object.values(ranksOf({}, 4))).toEqual(Array(5).fill(ACT_FLOOR[4])) })
})

it('the strip still says who’s next once a machine’s been borrowed', () => {
  const s = start([a(['take-over'], [3, 6], { charge: 1 }), x([3, 3], { machine: true }), rig('y', 'foe', [0, 0], { first: 60 })])
  expect(upcoming(play(s, does([3, 6], { kind: 'take-over', unit: 'x' })).state, 2).map((u) => u.id)).toEqual(['x', 'y'])
})
