// A crew grows over its fights (docs/rpg/definition.md §10), and what it's grown into reaches the next fight from the save, with each
// Heroine's own sheet from the pack.
import { viewBond, type World } from '@luismlorenzana/uma-engine'
import { describe, expect, it } from 'vitest'
import { canChip, careful, chipsFor, CONTRACTS, crewHas, crewLevel, JOB_SKILLS, NEW_CREW, OWN_JOB, PARTNER_AT, partnerRank, PLAIN_STATS, ranksFor, ranksOf, reopen, rpg, unitOf, waits, type Act, type BackId, type CrewBook, type RpgCommand, type RpgState, type Sheet, type SkillId } from './index'

const world = { random: () => () => 0.37, bond: (her: string) => viewBond(her, { tier: null, bar: 0 }) } as unknown as World
const FIVE = ['a1', 'a2', 'a3', 'a4', 'a5']
const apply = (s: RpgState, c: RpgCommand) => rpg.apply(s, c, world).state
/** Goes in, plays it out the way the game's own careful player would, and comes home. */
async function mission(s: RpgState, encounter: string, extra: Partial<Extract<RpgCommand, { type: 'rpg/begin' }>> = {}, player = careful(1, 0)): Promise<RpgState> {
  let now = apply(s, { type: 'rpg/begin', encounter, party: FIVE, ...extra })
  for (let i = 0; i < 90 && !reopen(now.fight!).state.over; i += 1) {
    now = apply(now, { type: 'rpg/turn', turn: player(reopen(now.fight!).state) })
    if (i % 5 === 0) await new Promise((r) => setImmediate(r))
  }
  return apply(now, { type: 'rpg/finish' })
}
const sheet = (id: string, more: Partial<Sheet> = {}): Sheet => ({ id, role: 'med', stats: PLAIN_STATS, habit: 'patient', signature: { shape: 'ring', twist: 'burn' }, party: 'x', ...more })

describe('a crew that grows', () => {
  it('starts at level 1, with the first act’s floor under every job', () => {
    const s = apply(rpg.start(world), { type: 'rpg/begin', encounter: 'the-sweep', party: FIVE })
    expect(s.fight!.crew).toMatchObject({ her: { level: 1, ranks: { med: 1, deck: 1 } } })
  })
  it('grows over a party’s fights: a level a win, a mission in her job for each who went, and a mission together for each pair', async () => {
    let s = rpg.start(world)
    for (let i = 0; i < PARTNER_AT[0]!; i += 1) s = await mission(s, 'the-sweep')
    const book = s.crew!
    expect(book.missions).toBeGreaterThanOrEqual(1)
    // The seat she's in is the job she practises: the Med's seat is the fifth.
    // The seat she's in is the job she practises: the Med's seat is the fifth. With no sheet, it's her own role too.
    expect(book.practice['a5']).toEqual({ med: PARTNER_AT[0]! * OWN_JOB })
    expect(Object.values(book.together)).toEqual(Array.from({ length: 10 }, () => PARTNER_AT[0]))
    const next = apply(s, { type: 'rpg/begin', encounter: 'the-sweep', party: FIVE })
    expect(next.fight!.crew!['her']).toMatchObject({ level: crewLevel(book.missions), partners: { blade: 1, gun: 1, net: 1, med: 1 } })
  }, 120_000)
  it('learns her own role half as fast again, from her sheet', async () => {
    const s = await mission(rpg.start(world), 'the-sweep', { sheets: { a5: sheet('a5', { role: 'med' }), a1: sheet('a1', { role: 'deck' }) } })
    expect([s.crew!.practice['a5']!.med, s.crew!.practice['a1']!.launcher]).toEqual([1.5, 1])
  }, 60_000)
  it('keeps the floor that rises with the acts', () => {
    const s = apply(rpg.start(world), { type: 'rpg/begin', encounter: 'the-conductor', party: FIVE, act: 3 })
    expect(s.fight!.crew!['net']!.ranks).toMatchObject({ deck: 2, med: 2 })
  })
})

describe('growth as the page counts it (definition section 10)', () => {
  it('raises the level for a story mission won, never for a contract, however often it’s won', async () => {
    const story = await mission(rpg.start(world), 'the-sweep')
    expect(story.crew!.missions).toBe(1)
    let s = rpg.start(world)
    for (const m of [...CONTRACTS, ...CONTRACTS]) {
      s = await mission(s, m.id)
      expect(s.crew!.missions, m.id).toBe(0)
    }
    expect(Object.values(s.won).reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(2)
  }, 120_000)
  it('counts a lost mission for practice and partners, and for no level', async () => {
    const s = await mission(rpg.start(world), 'the-sweep', {}, waits)
    expect(s.won['the-sweep']).toBeUndefined()
    expect([s.crew!.missions, s.crew!.practice['a5'], Object.values(s.crew!.together).length]).toEqual([0, { med: 1.5 }, 10])
  }, 60_000)
  it('gives a job rank at 3, 7, 12 and 18 missions, a partner rank at 2, 6 and 12, and a floor of 1, 1, 2 and 3 by act', () => {
    expect([0, 2.9, 3, 6.9, 7, 11.9, 12, 17.9, 18, 40].map((n) => ranksOf({ deck: n }, 1).deck)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5])
    expect([0, 1, 2, 5, 6, 11, 12, 30].map(partnerRank)).toEqual([0, 0, 1, 1, 2, 2, 3, 3])
    expect(([1, 2, 3, 4] as const).map((act) => ranksOf({}, act).med)).toEqual([1, 1, 2, 3])
    expect(ranksOf({ med: 7 }, 4).med).toBe(3)
  })
  it('puts one more of a part on the shelf at five of the levels: 3, 6, 11, 13 and 18', () => {
    expect([1, 2, 3, 5, 6, 10, 11, 12, 13, 17, 18, 20].map((l) => crewHas(l).shelf)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5])
  })
  it('never moves a tier with a partner rank, and a tier never moves a partner rank', async () => {
    const bonded = { random: () => () => 0.37, bond: (her: string) => viewBond(her, { tier: 'true-love', bar: 90 }) } as unknown as World
    const book: CrewBook = { ...NEW_CREW, together: { 'a1+a2': 6 } }
    const go = (w: World) => rpg.apply({ ...rpg.start(w), crew: book }, { type: 'rpg/begin', encounter: 'the-sweep', party: FIVE }, w).state.fight!.crew!['her']!.partners
    expect(go(bonded)).toEqual(go(world))
    expect(go(world)).toEqual({ blade: 2 })
    // What a fight hands back says nothing of a tier: only Life moves one.
    let now = apply({ ...rpg.start(world), crew: book }, { type: 'rpg/begin', encounter: 'the-sweep', party: FIVE })
    for (let i = 0; i < 90 && !reopen(now.fight!).state.over; i += 1) now = apply(now, { type: 'rpg/turn', turn: careful(1, 0)(reopen(now.fight!).state) })
    const { events } = rpg.apply(now, { type: 'rpg/finish' }, world)
    expect(events?.map((e) => [e.type, Object.keys((e as { report: object }).report).sort()])).toEqual([['battle/done', ['barSpent', 'encounter', 'fought', 'found', 'freed', 'moments', 'won']]])
  }, 60_000)
})

describe('her own sheet', () => {
  it('changes the fight: her speed, her habit and her signature are hers, not the seat’s', () => {
    const plain = reopen(apply(rpg.start(world), { type: 'rpg/begin', encounter: 'the-sweep', party: FIVE }).fight!).state
    const quick = reopen(apply(rpg.start(world), { type: 'rpg/begin', encounter: 'the-sweep', party: FIVE, sheets: { a1: sheet('a1', { stats: { ...PLAIN_STATS, speed: 5, stamina: 1 }, habit: 'first-in', signature: { shape: 'cone', twist: 'soak' } }) } }).fight!).state
    const setup = (s: typeof plain) => s.mission.units.find((u) => u.id === 'her')!
    expect(setup(quick).every).toBeLessThan(setup(plain).every)
    expect(setup(quick).hp.core).toBeLessThan(setup(plain).hp.core)
    expect([setup(quick).habit, setup(quick).signature]).toEqual(['first-in', { shape: 'cone', twist: 'soak' }])
    expect(setup(plain).signature).toEqual({ shape: 'line', twist: 'later' })
  })
})

describe('the Chip', () => {
  const practised = (her: string, deck: number): RpgState => ({ ...rpg.start(world), crew: { ...NEW_CREW, practice: { [her]: { deck } } } })
  it('is shut until she has a second rank in a job that isn’t her role, even to a skill she has at the first', () => {
    expect(chipsFor(ranksOf({}, 1), 'launcher')).toEqual([])
    expect(() => apply(rpg.start(world), { type: 'rpg/chip', her: 'a1', skill: 'wall', role: 'launcher' })).toThrow('hasn’t learned')
    // A second rank in her own role opens nothing.
    expect(chipsFor(ranksOf({ launcher: 3 }, 1), 'launcher')).toEqual([])
    expect(chipsFor(ranksOf({ deck: 3 }, 1), 'launcher')).toEqual(['wall', 'jump', 'jam', 'lock', 'mend'])
  })
  it('offers in the Hangar exactly what the save takes, in every act', () => {
    const roles = Object.keys(JOB_SKILLS) as BackId[], skills = roles.flatMap((r) => JOB_SKILLS[r]) as SkillId[]
    for (const act of [1, 2, 3, 4] as Act[]) for (const deck of [0, 3, 7]) for (const role of roles) {
      const book: CrewBook = { ...NEW_CREW, practice: { a1: { deck } } }, offered = chipsFor(ranksFor(book, 'a1', act), role)
      for (const skill of skills) {
        expect(canChip(book, 'a1', skill, role, act), `${act} ${deck} ${role} ${skill}`).toBe(offered.includes(skill))
        const took = () => apply({ ...rpg.start(world), crew: book }, { type: 'rpg/chip', her: 'a1', skill, role, act })
        if (offered.includes(skill)) expect(took().crew!.chips).toEqual({ a1: skill })
        else expect(took).toThrow('hasn’t learned')
      }
    }
  })
  it('opens at its rank: a skill she’s learned in a job that isn’t her own', () => {
    expect(() => apply(rpg.start(world), { type: 'rpg/chip', her: 'a1', skill: 'lock', role: 'launcher' })).toThrow('hasn’t learned')
    const s = apply(practised('a1', 3), { type: 'rpg/chip', her: 'a1', skill: 'lock', role: 'launcher' })
    expect(s.crew!.chips).toEqual({ a1: 'lock' })
    expect(() => apply(practised('a1', 3), { type: 'rpg/chip', her: 'a1', skill: 'take-over', role: 'launcher' })).toThrow()
  })
  it('goes out with her, and she can use it', () => {
    const s = apply(apply(practised('a1', 3), { type: 'rpg/chip', her: 'a1', skill: 'lock', role: 'launcher' }), { type: 'rpg/begin', encounter: 'the-sweep', party: FIVE })
    const state = reopen(s.fight!).state
    expect(state.mission.units.find((u) => u.id === 'her')!.skills).toContain('lock')
    expect(unitOf(state, 'her')).toBeDefined()
  })
  it('never goes where the rigs can’t change', () => {
    const s = apply(apply(practised('a1', 3), { type: 'rpg/chip', her: 'a1', skill: 'lock', role: 'launcher' }), { type: 'rpg/begin', encounter: 'shift-change', party: FIVE.slice(0, 3) })
    expect(s.fight!.kit).toEqual({})
  })
})

describe('the save', () => {
  it('keeps all of it through a reload', async () => {
    const s = await mission(rpg.start(world), 'the-sweep', { sheets: { a2: sheet('a2') } })
    const back = JSON.parse(JSON.stringify(s)) as RpgState
    expect(back).toEqual(s)
    const a = apply(s, { type: 'rpg/begin', encounter: 'the-sweep', party: FIVE }), b = apply(back, { type: 'rpg/begin', encounter: 'the-sweep', party: FIVE })
    expect(reopen(b.fight!).state).toEqual(reopen(a.fight!).state)
  }, 60_000)
})
