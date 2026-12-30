// A crew grows over its fights (docs/rpg/definition.md §10), and what it's grown into reaches the next fight from the save, with each
// Heroine's own sheet from the pack.
import { viewBond, type World } from '@luismlorenzana/uma-engine'
import { describe, expect, it } from 'vitest'
import { careful, crewLevel, NEW_CREW, OWN_JOB, PARTNER_AT, PLAIN_STATS, reopen, rpg, unitOf, type RpgCommand, type RpgState, type Sheet } from './index'

const world = { random: () => () => 0.37, bond: (her: string) => viewBond(her, { tier: null, bar: 0 }) } as unknown as World
const FIVE = ['a1', 'a2', 'a3', 'a4', 'a5']
const apply = (s: RpgState, c: RpgCommand) => rpg.apply(s, c, world).state
/** Goes in, plays it out the way the game's own careful player would, and comes home. */
async function mission(s: RpgState, encounter: string, extra: Partial<Extract<RpgCommand, { type: 'rpg/begin' }>> = {}): Promise<RpgState> {
  let now = apply(s, { type: 'rpg/begin', encounter, party: FIVE, ...extra })
  for (let i = 0; i < 90 && !reopen(now.fight!).state.over; i += 1) {
    now = apply(now, { type: 'rpg/turn', turn: careful(1, 0)(reopen(now.fight!).state) })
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
