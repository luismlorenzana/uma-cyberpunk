// Stakes inside an Operation (docs/rpg/definition.md §3, "What carries", and §8, "Salvage"): what breaks carries to its next board,
// cracked, with the Charge left; one stop, the ship's or the ground's; and two parts kept of what you left whole.
import { viewBond, type World } from '@luismlorenzana/uma-engine'
import { describe, expect, it } from 'vitest'
import { CARRIED_SHARE, careful, CHARGE_MAX, groundStop, MISSIONS, operationOf, prepare, reopen, rpg, salvage, seatsOf, step, waits, wornBy, type Carried, type Fight, type RpgCommand, type RpgState } from './index'

const world = { random: () => () => 0.37, bond: (her: string) => viewBond(her, { tier: null, bar: 0 }) } as unknown as World
const FIVE = ['a1', 'a2', 'a3', 'a4', 'a5']
const apply = (s: RpgState, c: RpgCommand) => rpg.apply(s, c, world).state
const CAPITAL = 'home/nacre/capital'
/** Fought to the end by a player who always chooses well. */
async function fought(s: RpgState): Promise<RpgState> {
  for (let i = 0; i < 90 && !reopen(s.fight!).state.over; i += 1) {
    s = apply(s, { type: 'rpg/turn', turn: careful(1, 0)(reopen(s.fight!).state) })
    if (i % 5 === 0) await new Promise((r) => setImmediate(r))
  }
  return s
}

describe('an Operation', () => {
  it('is a chapter from the second act on: a capital’s, a node’s, the crossing’s and the expedition’s', () => {
    expect(['home/nacre/capital/road', 'home/virelai/node/objective', 'pair/3/crossing/road', 'pair/12/expedition/objective'].map(operationOf)).toEqual(['home/nacre/capital', 'home/virelai/node', 'pair/3/crossing', 'pair/12/expedition'])
    expect(['party/1/strike/road', 'party/4/freed/objective', 'party/2/lieutenant/objective', 'dry-lock'].map(operationOf)).toEqual([undefined, undefined, undefined, undefined])
  })
  it('brings what broke in cracked, at half, by slot, and the Charge she had left; full Charge is the most anybody holds', () => {
    const seat = seatsOf('capital-nacre')[0]!, plain = prepare('capital-nacre', 1).state.units.find((u) => u.id === seat)!, setup = MISSIONS['capital-nacre']!.units.find((u) => u.id === seat)!
    const brings = (terms: Parameters<typeof prepare>[5]) => prepare('capital-nacre', 1, {}, undefined, undefined, terms).state
    const worn = brings({ carried: { [seat]: { broken: ['left', 'core'], charge: 0 } } }), her = worn.units.find((u) => u.id === seat)!
    expect([her.hp.left, her.hp.core, her.hp.right, her.kneels, her.broken]).toEqual([Math.ceil(setup.hp.left * CARRIED_SHARE), Math.ceil(setup.hp.core * CARRIED_SHARE), plain.hp.right, false, []])
    // What she comes in with is what she had left, never more than she'd have started with; her first turn adds to it, as anybody's does.
    const comes = (s: ReturnType<typeof brings>) => s.mission.units.find((u) => u.id === seat)!.charge
    expect([comes(worn), comes(brings({ carried: { [seat]: { broken: [], charge: 9 } } })), comes(prepare('capital-nacre', 1).state)]).toEqual([0, setup.charge, setup.charge])
    expect(seatsOf('capital-nacre').map((id) => brings({ full: true }).mission.units.find((u) => u.id === id)!.charge)).toEqual(seatsOf('capital-nacre').map(() => CHARGE_MAX))
  })
  it('keeps what the road left, in the save, for the objective, and for nothing else', async () => {
    let s = apply(rpg.start(world), { type: 'rpg/begin', encounter: 'the-roofs', party: FIVE, operation: CAPITAL })
    s = await fought(s)
    const after = reopen(s.fight!).state, who = s.fight!.who
    s = apply(s, { type: 'rpg/finish' })
    expect(s.carried).toEqual({ operation: CAPITAL, worn: wornBy(after, who) })
    expect(Object.keys(s.carried!.worn).sort()).toEqual([...FIVE].sort())
    // Into the objective, by seat: whoever's now in which seat brings her own.
    const into = apply(s, { type: 'rpg/begin', encounter: 'capital-nacre', party: [...FIVE].reverse(), operation: CAPITAL })
    const seats = seatsOf('capital-nacre')
    expect(into.fight!.terms!.carried).toEqual(Object.fromEntries(seats.map((seat, i) => [seat, s.carried!.worn[[...FIVE].reverse()[i]!]!])))
    expect(into.carried).toEqual(s.carried)
    // Anything else, and it's gone.
    expect(apply(s, { type: 'rpg/begin', encounter: 'capital-nacre', party: FIVE, operation: 'home/arclight/capital' }).carried).toBeUndefined()
    expect(apply(s, { type: 'rpg/begin', encounter: 'the-sweep', party: FIVE }).carried).toBeUndefined()
  }, 60_000)

  it('carries nothing from a board that’s lost: the road begun again comes in as it first did', async () => {
    let s = apply(rpg.start(world), { type: 'rpg/begin', encounter: 'the-roofs', party: FIVE, operation: CAPITAL })
    for (let i = 0; i < 90 && !reopen(s.fight!).state.over; i += 1) s = apply(s, { type: 'rpg/turn', turn: waits(reopen(s.fight!).state) })
    expect(reopen(s.fight!).state.over).toMatchObject({ won: false })
    s = apply(s, { type: 'rpg/finish' })
    expect(s.carried).toBeUndefined()
    const again = apply(s, { type: 'rpg/begin', encounter: 'the-roofs', party: FIVE, operation: CAPITAL })
    expect(again.fight!.terms?.carried).toBeUndefined()
    const fresh = prepare('the-roofs', again.fight!.seed).state
    expect(reopen(again.fight!).state.units.map((u) => [u.id, u.hp, u.charge])).toEqual(fresh.units.map((u) => [u.id, u.hp, u.charge]))
  }, 60_000)

  it('keeps the road’s breaks for the objective’s next try when the objective’s lost', () => {
    const road: Carried = { operation: CAPITAL, worn: { a1: { broken: ['left'], charge: 0 } } }
    let s = apply({ ...rpg.start(world), carried: road }, { type: 'rpg/begin', encounter: 'capital-nacre', party: FIVE, operation: CAPITAL })
    for (let i = 0; i < 90 && !reopen(s.fight!).state.over; i += 1) s = apply(s, { type: 'rpg/turn', turn: waits(reopen(s.fight!).state) })
    expect(reopen(s.fight!).state.over).toMatchObject({ won: false })
    s = apply(s, { type: 'rpg/finish' })
    expect(s.carried).toEqual(road)
  }, 60_000)

  it('mends whatever didn’t break: a part hit but standing comes in whole, a broken one cracked', () => {
    const seat = seatsOf('capital-nacre')[0]!, setup = MISSIONS['capital-nacre']!.units.find((u) => u.id === seat)!
    // Her left arm down to 1, her right at nothing, after a road.
    const s = prepare('capital-nacre', 1).state, her = s.units.find((u) => u.id === seat)!
    her.hp.left = 1; her.hp.right = 0
    const worn = wornBy(s, { [seat]: 'a1' })
    expect(worn.a1!.broken).toEqual(['right'])
    const next = prepare('capital-nacre', 1, {}, undefined, undefined, { carried: { [seat]: worn.a1! } }).state.units.find((u) => u.id === seat)!
    expect([next.hp.left, next.hp.right]).toEqual([setup.hp.left, Math.ceil(setup.hp.right * 0.5)])
  })

  it('brings the second five of a pair’s linked boards in whole: nobody’s on both', () => {
    const road: Carried = { operation: 'pair/3/crossing', worn: Object.fromEntries(FIVE.map((id) => [id, { broken: ['left', 'legs'], charge: 0 }])) }
    const other = ['b1', 'b2', 'b3', 'b4', 'b5']
    const into = apply({ ...rpg.start(world), carried: road }, { type: 'rpg/begin', encounter: 'capital-nacre', party: other, operation: 'pair/3/crossing' })
    expect(into.fight!.terms?.carried).toBeUndefined()
    expect(into.carried).toEqual(road)
  })
})

describe('its one stop', () => {
  const hurt: Carried = { operation: CAPITAL, worn: { a1: { broken: ['left', 'legs'], charge: 0 }, a2: { broken: ['core'], charge: 1 }, a3: { broken: ['right'], charge: 0 } } }
  it('is one of three on the ground: mend two parts, stand somebody up whole, or full Charge', () => {
    expect(groundStop(hurt, { mend: [{ her: 'a1', part: 'left' }, { her: 'a3', part: 'right' }] }).worn).toMatchObject({ a1: { broken: ['legs'] }, a3: { broken: [] } })
    expect(groundStop(hurt, { stand: 'a2' }).worn.a2!.broken).toEqual([])
    expect(groundStop(hurt, { charge: true })).toMatchObject({ full: true, stopped: true })
    expect(() => groundStop(hurt, { mend: [{ her: 'a1', part: 'left' }, { her: 'a1', part: 'legs' }, { her: 'a3', part: 'right' }] })).toThrow('two parts at most')
    expect(() => groundStop(hurt, { mend: [{ her: 'a2', part: 'core' }] })).toThrow('isn’t broken')
    expect(() => groundStop(hurt, { mend: [{ her: 'a3', part: 'left' }] })).toThrow('isn’t broken')
    expect(() => groundStop(hurt, { stand: 'a1' })).toThrow('came through whole')
    expect(() => groundStop(groundStop(hurt, { charge: true }), { stand: 'a2' })).toThrow('had your stop')
  })
  it('is one an Operation: the ship’s or the ground’s, never both', () => {
    const anyway = { below: 'capital-nacre', approach: { broken: [], low: true, quick: false, hard: true } }
    const s: RpgState = { ...rpg.start(world), carried: hurt, approach: anyway }
    const shipped = apply(s, { type: 'rpg/repair' })
    expect([shipped.approach!.approach.repaired, shipped.carried!.stopped]).toEqual([true, true])
    expect(() => apply(shipped, { type: 'rpg/repair', ground: { charge: true } })).toThrow('had your stop')
    const grounded = apply(s, { type: 'rpg/repair', ground: { stand: 'a2' } })
    expect(() => apply(grounded, { type: 'rpg/repair' })).toThrow('had your stop')
    expect(() => apply(rpg.start(world), { type: 'rpg/repair', ground: { charge: true } })).toThrow('nothing carried')
    // Full Charge goes into the next board, and only that one: it's kept while she fights it, so a lost board's next try has it too, and a
    // won board carries on only what it left.
    const full = apply({ ...rpg.start(world), carried: hurt }, { type: 'rpg/repair', ground: { charge: true } })
    const into = apply(full, { type: 'rpg/begin', encounter: 'capital-nacre', party: FIVE, operation: CAPITAL })
    expect([into.fight!.terms!.full, into.carried!.full, into.carried!.stopped]).toEqual([true, true, true])
  })
})

describe('salvage (§8)', () => {
  it('is two parts you choose from what you left whole, and what you fetched besides', async () => {
    let s = await fought(apply(rpg.start(world), { type: 'rpg/begin', encounter: 'dry-lock', party: FIVE }))
    const after = reopen(s.fight!).state, offered = salvage(after)
    expect(after.over?.won && offered.length).toBeGreaterThan(2)
    expect(() => apply(s, { type: 'rpg/finish', keep: offered.slice(0, 3) })).toThrow('Two parts')
    expect(() => apply(s, { type: 'rpg/finish', keep: ['arm/nothing-here'] })).toThrow('Two parts')
    // Each whole part is one to keep: the same one twice only if two of it were left whole.
    const times = (id: string) => offered.filter((x) => x === id).length, single = offered.find((id) => times(id) === 1)
    if (single) expect(() => apply(s, { type: 'rpg/finish', keep: [single, single] })).toThrow('Two parts')
    const counts = (ids: readonly string[]) => ids.reduce<Record<string, number>>((m, id) => ({ ...m, [id]: (m[id] ?? 0) + 1 }), {})
    const picked = [offered[2]!, offered[0]!], { state, events } = rpg.apply(s, { type: 'rpg/finish', keep: picked }, world)
    expect(state.bag).toEqual(counts([...picked, ...after.found]))
    expect(events).toMatchObject([{ type: 'battle/done', report: { found: [...picked, ...after.found].map((id) => ({ id, count: 1 })) } }])
    // Said nothing about it, it's the first two.
    s = apply(s, { type: 'rpg/finish' })
    expect(s.bag).toEqual(counts([...offered.slice(0, 2), ...after.found]))
  }, 60_000)
})

describe('the simulator’s band (docs/rpg/definition.md §3)', () => {
  // A careful player, as the simulator's own: a good choice 85 times in 100, and otherwise a tap at random.
  const play = (f: Fight, i: number) => { while (!f.state.over && f.turns.length < 80) f = step(f, careful(0.85, i)(f.state)); return f }
  it('keeps a capital at least half as winnable after its road, and the stop’s best gets back to within a fifth', async () => {
    const won = { road: 0, fresh: 0, carried: 0, mend: 0, stand: 0, full: 0 }, seats = seatsOf('the-roofs'), on = seatsOf('capital-nacre')
    for (let i = 0; i < 16; i += 1) {
      const r = play(prepare('the-roofs', 100 + i), i)
      if (!r.state.over?.won) continue
      won.road += 1
      const c: Carried = { operation: CAPITAL, worn: wornBy(r.state, Object.fromEntries(seats.map((s) => [s, s]))) }
      const fight = (x?: Carried) => (play(prepare('capital-nacre', 500 + i, {}, undefined, undefined, x && { carried: Object.fromEntries(on.flatMap((s, k) => { const w = x.worn[seats[k]!]; return w ? [[s, w]] : [] })), ...(x.full && { full: true as const }) }), i).state.over?.won ? 1 : 0)
      const down = Object.entries(c.worn).find(([, w]) => w.broken.includes('core'))?.[0], parts = Object.entries(c.worn).flatMap(([her, w]) => w.broken.filter((p) => p !== 'core').map((part) => ({ her, part })))
      won.fresh += fight(); won.carried += fight(c)
      won.full += fight(groundStop(c, { charge: true })); won.stand += fight(down ? groundStop(c, { stand: down }) : c); won.mend += fight(parts.length ? groundStop(c, { mend: parts.slice(0, 2) }) : c)
      await new Promise((r) => setImmediate(r))
    }
    expect(won.carried).toBeGreaterThanOrEqual(won.fresh / 2)
    expect(Math.max(won.mend, won.stand, won.full)).toBeGreaterThanOrEqual(won.fresh * 0.8)
  }, 120_000)
})
