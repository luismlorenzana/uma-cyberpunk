// What carries between fights (docs/rpg/definition.md §3, §11 and §14): a named foe's scar, the briefing's difficulty, and the rooms the
// freed places give the ship, each from the save.
import { viewBond, type World } from '@luismlorenzana/uma-engine'
import { describe, expect, it } from 'vitest'
import { careful, MISSIONS, reopen, reopenSortie, ROOMS_FREED, rpg, SHIP, type RpgCommand, type RpgState } from './index'

const world = { random: () => () => 0.37, bond: (her: string) => viewBond(her, { tier: null, bar: 0 }) } as unknown as World
const FIVE = ['a1', 'a2', 'a3', 'a4', 'a5']
const apply = (s: RpgState, c: RpgCommand) => rpg.apply(s, c, world).state
const begin = (s: RpgState, encounter: string, terms?: Extract<RpgCommand, { type: 'rpg/begin' }>['terms']) => apply(s, { type: 'rpg/begin', encounter, party: FIVE, ...(terms && { terms }) })

describe('a scar (RG11)', () => {
  it('is the first part you broke of a named foe, kept, and the one who comes back carries it', async () => {
    let s = begin(rpg.start(world), 'the-challenge')
    for (let i = 0; i < 90 && !reopen(s.fight!).state.over; i += 1) {
      s = apply(s, { type: 'rpg/turn', turn: careful(1, 0)(reopen(s.fight!).state) })
      if (i % 5 === 0) await new Promise((r) => setImmediate(r))
    }
    const slot = 'arclight.outer.lieutenant-1', broken = reopen(s.fight!).state.units.find((u) => u.id === 'lieutenant')!.broken[0]
    s = apply(s, { type: 'rpg/finish' })
    expect(broken).toBeDefined()
    expect(s.scars).toEqual({ [slot]: broken })
    // The conductor has her back, with that part rebuilt heavier.
    const back = (state: RpgState) => reopen(begin(state, 'the-conductor').fight!).state.mission.units.find((u) => u.id === 'back')!
    expect(begin(s, 'the-conductor').fight!.terms).toMatchObject({ scars: { [slot]: broken } })
    expect(back(s).hp[broken!]).toBeGreaterThan(back(rpg.start(world)).hp[broken!])
    // And it's the first she remembers: another fight doesn't change it.
    expect(apply({ ...s, fight: begin(s, 'the-challenge').fight }, { type: 'rpg/leave' }).scars).toEqual(s.scars)
  }, 60_000)
  it('only goes to a fight that has somebody coming back', () => {
    const s = { ...rpg.start(world), scars: { 'arclight.outer.lieutenant-1': 'right' as const } }
    expect(begin(s, 'the-sweep').fight!.terms).toBeUndefined()
  })
})

describe('the difficulty (RG21)', () => {
  it('is picked at the briefing, kept, and every fight after is on it, but her opening', () => {
    const s = apply(rpg.start(world), { type: 'rpg/difficulty', difficulty: 'story' })
    const f = begin(s, 'the-sweep').fight!
    expect([f.terms?.difficulty, reopen(f).state.mission.temper]).toEqual(['story', 'gentle'])
    expect(apply(s, { type: 'rpg/begin', encounter: 'last-lift', party: ['a1'], terms: { opening: 'short' } }).fight!.terms).toEqual({ opening: 'short' })
    expect(reopen(begin(apply(s, { type: 'rpg/difficulty', difficulty: 'hard' }), 'the-sweep').fight!).state.mission.temper).toBe('fierce')
  })
})

describe('the rooms the freed places give (§3)', () => {
  it('come one a capital freed, in order: the Battery, the Med bay, the Flight deck, the Workshop and the Reactor', () => {
    expect(ROOMS_FREED).toEqual(['battery', 'med-bay', 'flight-deck', 'workshop', 'reactor'])
  })
  it('give the Captain the Orders that need a room', () => {
    const f = begin(rpg.start(world), 'the-sweep', { rooms: ['battery', 'med-bay', 'flight-deck'] }).fight!
    expect(reopen(f).state.mission.calls).toEqual(['strike-from-orbit', 'pull-her-out', 'drop-a-wall'])
  })
  it('the Workshop makes every part of the rigs a Mark better, on every difficulty', () => {
    const core = (terms?: Extract<RpgCommand, { type: 'rpg/begin' }>['terms']) => reopen(begin(rpg.start(world), 'the-sweep', terms).fight!).state.mission.units.find((u) => u.id === 'her')!.hp.core
    expect(core({ rooms: ['workshop'] })).toBeGreaterThan(core())
    expect(core({ rooms: ['workshop'], difficulty: 'hard' })).toBe(core({ rooms: ['workshop'] }))
    expect(MISSIONS['the-sweep']!.units.find((u) => u.id === 'her')!.rig!.marks).toBeUndefined()
  })
  it('the Reactor gives a Power more on the bridge, every round', () => {
    const who = { helm: 'b1', guns: 'b2', shields: 'b3', engineering: 'b4' } as const, crew = { helm: 'thruster', guns: 'launcher', shields: 'bulwark', engineering: 'med' } as const
    const s = apply(rpg.start(world), { type: 'rpg/embark', picket: 'picket', who, crew, rooms: ['reactor'] })
    expect(reopenSortie(s.sortie!).ship.power).toBe(SHIP.power + 1)
    const after = apply(s, { type: 'rpg/sail', orders: [] })
    expect(reopenSortie(after.sortie!).ship.power).toBe(SHIP.power + 1)
    expect(JSON.parse(JSON.stringify(after.sortie))).toEqual(after.sortie)
  })
})
