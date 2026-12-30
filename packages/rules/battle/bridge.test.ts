// The bridge's promises (docs/rpg/definition.md §13): a plan you can read, parts worth choosing between, and no order that
// wins by being given over and over.
import { describe, expect, it } from 'vitest'
import { viewBond, type World } from '@luismlorenzana/uma-engine'
import { ANYWAY, approachOf, below, costOf, embark, FLANKS, knacks, launch, lookAhead, MISSIONS, order, ordersOf, PICKET, prepare, raisedOf, refused, reopen, reopenSortie, replay, reroutedOf, resume, rpg, sail, SHIP, SHIP_PARTS, shotOf, step, threats, unitOf, type Approach, type Command, type Crewed, type RpgCommand, type RpgState, type Ship, type ShipPart } from './index'
import { roll } from './rng'
import { PLAIN_STATS } from './sheet'

/** `close+fire:guns / flak`: a round's orders, and the next's. */
const read = (line: string): Command[][] => line.split(' / ').map((r) => r.split('+').filter(Boolean).map((c) => { const [k, v] = c.split(':'); return (k === 'fire' ? { do: k, at: v } : k === 'raise' ? { do: k, side: v } : k === 'turn' ? { do: k, to: v } : k === 'mend' ? { do: k, station: v } : { do: k }) as Command }))
const broken = (s: Ship) => SHIP_PARTS.filter((p) => s.hp[p] <= 0)
const fly = (p: (s: Ship) => Command[]) => { let s = launch(PICKET); while (!s.over) s = sail(s, p(s)).ship; return s }
/** As many of these as there's Power for. */
const fill = (s: Ship, want: Command[]) => want.reduce<Command[]>((have, c) => (refused(s, [...have, c]) ? have : [...have, c]), [])
const fire = (s: Ship): Command[] => { const at = SHIP_PARTS.find((p) => s.hp[p] > 0); return at ? [{ do: 'fire', at }, { do: 'fire', at }] : [] }

/** Every three there are, and a way to have them and still land. Found by looking through a few hundred ways a round. */
const THREE: Readonly<Record<string, string>> = {
  'guns,relay,hangar': 'close+raise:bow+fire:guns / raise:starboard+fire:guns+fire:hangar / close+flak+fire:hangar / turn:starboard+close+fire:relay / mend:shields+turn:port+close+raise:bow',
  'guns,relay,tail': 'raise:starboard+fire:guns+fire:guns / flak+fire:guns+fire:tail / close+raise:bow+fire:tail / close+flak+fire:relay / reroute+turn:port+close',
  'guns,relay,engines': 'raise:starboard+fire:guns+fire:guns / flak+fire:guns+fire:relay / reroute+raise:starboard+fire:relay / close+flak+fire:engines+fire:engines / reroute+turn:starboard+close',
  'guns,hangar,tail': 'raise:starboard+fire:guns+fire:guns / reroute+flak+fire:guns / close+raise:starboard+fire:hangar+fire:hangar / close+raise:starboard+fire:tail / turn:port+close+fire:tail',
  'guns,hangar,engines': 'raise:starboard+fire:guns+fire:guns / reroute+flak+fire:guns / close+raise:starboard+fire:hangar+fire:hangar / raise:starboard+fire:engines+fire:engines / reroute+turn:starboard+close',
  'guns,tail,engines': 'raise:starboard+fire:guns+fire:guns / flak+fire:guns+fire:tail / close+raise:bow+fire:tail / flak+fire:engines+fire:engines / reroute+turn:port+close',
  'relay,hangar,tail': 'raise:bow+fire:relay+fire:relay / reroute+flak+fire:tail / close+raise:bow+fire:hangar+fire:hangar / turn:port+close+fire:tail / mend:shields+turn:bow+close+raise:bow',
  'relay,hangar,engines': 'raise:bow+fire:relay+fire:relay / reroute+flak+fire:engines / close+raise:starboard+fire:hangar+fire:hangar / raise:bow+fire:engines+fire:engines / mend:helm+turn:port+close+raise:bow',
  'relay,tail,engines': 'raise:bow+fire:relay+fire:relay / reroute+flak+fire:tail / close+raise:bow+fire:tail+fire:engines / raise:bow+raise:starboard+flak+fire:engines / reroute+turn:port+close',
  'hangar,tail,engines': 'close+raise:starboard+fire:engines / raise:bow+raise:starboard+flak+fire:engines / raise:bow+fire:hangar+fire:hangar / raise:bow+fire:tail+fire:tail / mend:helm+turn:port+close+raise:port',
}

describe('the picket', () => {
  it.each([
    ['does nothing', () => []], ['only closes in', (s: Ship) => fill(s, [{ do: 'close' }])], ['only fires', (s: Ship) => fill(s, fire(s))],
    ['only raises shields', (s: Ship) => fill(s, FLANKS.map((side) => ({ do: 'raise', side })))], ['closes in and fires', (s: Ship) => fill(s, [{ do: 'close' }, ...fire(s)])],
  ] as const)('is never reached by someone who %s', (_, p) => { expect(fly(p).over).toMatchObject({ landed: false }) })
  it.each(Object.entries(THREE))('can lose %s and still be landed under', (want, line) => {
    const { ship } = resume(PICKET, read(line))
    expect(ship.over).toEqual({ landed: true })
    expect(broken(ship)).toEqual(want.split(','))
    expect(ship.hull).toBeGreaterThan(SHIP.hull / 2)
  })
  it('can be reached by round three, with less of her broken', () => {
    const { ship } = resume(PICKET, read('close+raise:bow+fire:engines / close+raise:bow+fire:engines'))
    expect(ship).toMatchObject({ round: 2, over: { landed: true } })
    expect(approachOf(ship)).toMatchObject({ quick: true, hard: false, broken: ['engines'] })
  })
  it('is landed under by random orders about one time in twelve, nearly always the hard way (docs/bridge.md)', () => {
    let landed = 0, hard = 0
    for (let i = 0; i < 400; i += 1) { const { over } = fly((s) => { const all = ordersOf(s); return all[Math.floor(roll('ship', s.round, 'p', 'c', i) * all.length)]! }); if (over!.landed) { landed += 1; if (over!.hard) hard += 1 } }
    expect(landed / 400).toBeGreaterThan(0.04)
    expect(landed / 400).toBeLessThan(0.14)
    expect(hard / landed).toBeGreaterThan(0.9)
  }, 60_000)
})

describe('a round', () => {
  const at = (line: string) => resume(PICKET, read(line)).ship
  it('does what it says: the plan, the look ahead and the round agree, and nothing it was given changes', () => {
    const s = launch(PICKET), was = JSON.stringify(s), plan = threats(s), { cues } = lookAhead(s, [])!
    expect(plan.map((t) => t.kind)).toEqual(['gun', 'gun', 'launch'])
    expect(cues.flatMap((c) => (c.kind === 'taken' ? [c.soaked + c.through] : []))).toEqual(plan.flatMap((t) => (t.kind === 'gun' ? [t.power] : [])))
    expect(sail(s, []).cues).toEqual(cues)
    expect(JSON.stringify(s)).toBe(was)
  })
  it('stops what a part was about to do, when that part breaks first', () => {
    const s = { ...launch(PICKET), hp: { guns: 6, tail: 6, hangar: 6, relay: 12, engines: 18 } }
    expect(sail(s, [{ do: 'fire', at: 'guns' }]).cues.filter((c) => c.kind === 'taken').map((c) => c.kind === 'taken' && c.from)).toEqual(['tail'])
    expect(sail(s, [{ do: 'fire', at: 'hangar' }]).ship.fighters).toBe(0)
    expect(sail(s, []).ship.fighters).toBe(1)
  })
  it('has them run in round two, unless there’s nothing to run with', () => {
    expect(at('close+raise:bow / close+raise:bow').reach).toBe(1)
    expect(at('close+raise:bow+fire:engines / close+raise:bow+fire:engines').over).toEqual({ landed: true })
  })
  it('takes the aim off both guns when their relay goes', () => {
    const s = launch(PICKET), power = (x: Ship) => threats(x).flatMap((t) => (t.kind === 'gun' ? [t.power] : []))
    expect(power(s)).toEqual([9, 6])
    expect(power({ ...s, hp: { ...s.hp, relay: 0 } })).toEqual([7, 4])
  })
  it('hits the side you show, and the next one round', () => {
    const s = launch(PICKET), sides = (x: Ship) => threats(x).flatMap((t) => (t.kind === 'gun' ? [t.side] : []))
    expect(sides(s)).toEqual(['bow', 'starboard'])
    expect(sail(s, [{ do: 'turn', to: 'port' }]).cues.flatMap((c) => (c.kind === 'taken' && c.side ? [c.side] : []))).toEqual(['port', 'bow'])
  })
  it('knocks out the station behind a side it gets through, until it’s mended, and mending comes first', () => {
    const s = { ...launch(PICKET), shield: { port: 10, bow: 0, starboard: 10 } }, { ship } = sail(s, [])
    expect(ship.out).toEqual(['helm'])
    expect(refused(ship, [{ do: 'close' }])).toBe('That station’s out.')
    expect(refused(ship, [{ do: 'close' }, { do: 'mend', station: 'helm' }])).toBeNull()
  })
  it('never spends Power it hasn’t got, and carries over what was rerouted', () => {
    const s = launch(PICKET)
    expect(refused(s, [{ do: 'close' }, { do: 'fire', at: 'guns' }, { do: 'fire', at: 'guns' }])).toBe('There isn’t the Power for that.')
    expect(sail(s, [{ do: 'reroute' }]).ship.power).toBe(SHIP.power + SHIP.rerouted)
    expect(() => sail(s, [{ do: 'flak' }])).toThrow('nothing out there')
  })
  it('can be taken back three times, and plays the same again', () => {
    let f = read(THREE['guns,relay,tail']!).slice(0, 3).reduce(order, embark(PICKET))
    const was = f.ship
    f = order(f, { rewind: 1 })
    expect(f).toMatchObject({ rewinds: 1, ship: { round: 2 } })
    f = read(THREE['guns,relay,tail']!).slice(1, 3).reduce(order, f)
    expect(f.ship).toEqual(was)
    f = order(order(f, { rewind: 0 }), []); f = order(f, { rewind: 0 }); f = order(f, [])
    expect(() => order(f, { rewind: 0 })).toThrow('No more rounds')
  })
})

describe('what you broke up there', () => {
  const M = MISSIONS['dry-lock']!, ALL: Approach = { broken: SHIP_PARTS, low: false, quick: false, hard: false }, but = (...gone: ShipPart[]): Approach => ({ ...ALL, broken: SHIP_PARTS.filter((p) => !gone.includes(p)) })
  const ids = (a: Approach) => below(M, a).units.map((u) => u.id), changes = (a: Approach) => below(M, a).changes!.map((c) => c.id)
  it('isn’t there when you land', () => {
    expect(changes(ALL)).toEqual(['water'])
    expect(changes(but('guns'))).toEqual(['water', 'landing', 'landing-2'])
    expect(changes(but('tail'))).toEqual(['water', 'way-out', 'way-out-2'])
    expect(ids(ALL)).not.toContain('turret-1'); expect(ids(but('relay'))).toContain('turret-2')
    expect(ids(ALL)).not.toContain('late-1'); expect(ids(but('hangar'))).toContain('late-1')
    const lieutenant = (a: Approach) => below(M, a).units.find((u) => u.id === 'lieutenant')!.retreats
    expect(lieutenant(ALL)).toBeUndefined(); expect(lieutenant(but('engines'))).toBe(true)
  })
  it('pays for being quick, and costs for being hurt or late', () => {
    expect(below(M, { ...ALL, quick: true }).goal).toMatchObject({ until: 470 })
    expect(below(M, { ...ALL, low: true }).orders).toBe(1)
    expect(below(M, { ...ALL, hard: true }).units.filter((u) => u.side === 'crew').every((u) => u.charge === 0)).toBe(true)
    expect(() => below(M, { ...ALL, site: 'ledge' })).toThrow('quick enough')
  })
  it('leaves the dry lock as it was for anyone who came on foot, and replays the same for anyone who didn’t', () => {
    expect(prepare('dry-lock', 7).state.mission.units).toHaveLength(M.units.length)
    const a: Approach = { broken: ['engines'], low: true, quick: true, hard: false, site: 'ledge' }
    let f = prepare('dry-lock', 7, {}, a)
    for (let i = 0; i < 4; i += 1) { const u = unitOf(f.state, f.state.acting!); f = step(f, { unit: u.id, to: [u.x, u.z] }) }
    expect(replay('dry-lock', 7, f.turns, {}, a).state).toEqual(f.state)
    expect(step(f, { rewind: 2 }).state.mission.goal).toMatchObject({ until: 470 })
  })
  it('rains on the landing at its time, on whoever stayed there', () => {
    let f = prepare('dry-lock', 7, {}, but('guns'))
    while (f.state.time < 70) { const u = unitOf(f.state, f.state.acting!); f = step(f, { unit: u.id, to: [u.x, u.z] }) }
    expect(f.state.changed).toContain('landing')
    expect(unitOf(f.state, 'gun').hp.core).toBeLessThanOrEqual(18)
  })
})

// Ship combat (docs/bridge.md): four stations, each held by a Heroine, whose job shapes what it can do.
const FIT: Crewed = { helm: 'thruster', guns: 'launcher', shields: 'bulwark', engineering: 'med' }
const CREWS: readonly [string, Crewed | undefined][] = [
  ['nobody in particular', undefined], ['each at the station she’s made for', FIT], ['a Deck at engineering', { ...FIT, engineering: 'deck' }],
  ['all at the wrong ones', { helm: 'med', guns: 'bulwark', shields: 'thruster', engineering: 'launcher' }],
]
const crewed = (crew: Crewed | undefined, p: (s: Ship) => Command[]) => { let s = launch(PICKET, crew); while (!s.over) s = sail(s, p(s)).ship; return s }
describe('the four stations', () => {
  it('give what she’s made for: a free turn, harder shots, thicker shields, a free mend, more Power', () => {
    const s = launch(PICKET, FIT), plain = launch(PICKET)
    expect([costOf({ do: 'turn', to: 'port' }, s), costOf({ do: 'turn', to: 'port' }, plain), costOf({ do: 'close' }, s)]).toEqual([0, 1, 2])
    expect(sail(s, [{ do: 'fire', at: 'relay' }]).cues).toContainEqual(expect.objectContaining({ kind: 'shot', amount: SHIP.ours[0] + SHIP.steadier }))
    expect(sail(s, [{ do: 'raise', side: 'port' }]).ship.shield.port).toBe(SHIP.shieldMost + SHIP.thicker)
    expect(sail(plain, [{ do: 'raise', side: 'port' }]).ship.shield.port).toBe(SHIP.shieldMost)
    expect(costOf({ do: 'mend', station: 'helm' }, s)).toBe(0)
    expect(sail(launch(PICKET, { ...FIT, engineering: 'deck' }), [{ do: 'reroute' }]).ship.power).toBe(SHIP.power + SHIP.rerouted + 1)
    expect(knacks({ helm: 'med', guns: 'bulwark' })).toEqual([])
  })
  // The screen draws each station's numbers from these (`Bridge.tsx`), so they have to be what the round does.
  const STATS = [undefined, { guns: { ...PLAIN_STATS, power: 5 }, shields: { ...PLAIN_STATS, stamina: 5 }, engineering: { ...PLAIN_STATS, wit: 5 } }, { guns: { ...PLAIN_STATS, power: 1 }, shields: { ...PLAIN_STATS, stamina: 1 }, engineering: { ...PLAIN_STATS, wit: 1 } }] as const
  it.each(CREWS)('say what the round does with %s: a shot, a raise and a reroute', (_, crew) => {
    for (const stats of STATS) {
      const s = launch(PICKET, crew, [], stats), on = (all: Command[]) => sail({ ...s, out: [] }, all)
      for (const reach of [0, 1, 2]) expect(sail({ ...s, out: [], reach }, [{ do: 'fire', at: 'relay' }]).cues.find((c) => c.kind === 'shot')).toMatchObject({ amount: shotOf(s, reach) })
      for (const shield of [0, 4, 10, 16]) expect(sail({ ...s, out: [], shield: { ...s.shield, port: shield } }, [{ do: 'raise', side: 'port' }]).ship.shield.port).toBe(raisedOf(s, shield))
      expect(on([{ do: 'reroute' }]).ship.power - on([]).ship.power).toBe(reroutedOf(s))
    }
  })
  it('add what the docs say: a Launcher 3 a shot, a Bulwark 4 to a raise and its top, a Deck a Power, and each stat a point a step', () => {
    const plain = launch(PICKET), held = (crew: Crewed, stats?: Parameters<typeof launch>[3]) => launch(PICKET, crew, [], stats)
    expect(shotOf(held({ guns: 'launcher' }), 0) - shotOf(plain, 0)).toBe(3)
    expect(shotOf(held({}, { guns: { ...PLAIN_STATS, power: 5 } }), 1) - shotOf(plain, 1)).toBe(2)
    expect([raisedOf(plain, 4), raisedOf(held({ shields: 'bulwark' }), 4), raisedOf(held({ shields: 'bulwark' }), 16)]).toEqual([12, 16, 20])
    expect(raisedOf(held({}, { shields: { ...PLAIN_STATS, stamina: 5 } }), 4) - raisedOf(plain, 4)).toBe(2)
    expect([reroutedOf(plain), reroutedOf(held({ engineering: 'deck' })), reroutedOf(held({ engineering: 'deck' }, { engineering: { ...PLAIN_STATS, wit: 5 } }))]).toEqual([2, 3, 4])
  })
  it('is out from the start with nobody at it, until it’s mended', () => {
    const s = launch(PICKET, { helm: 'thruster', guns: 'launcher', shields: 'bulwark' })
    expect(s.out).toEqual(['engineering'])
    expect(refused(s, [{ do: 'reroute' }])).toBe('That station’s out.')
  })
  it.each(CREWS)('never lets one order win, with %s', (_, crew) => {
    const players: ((s: Ship) => Command[])[] = [() => [], (s) => fill(s, [{ do: 'close' }]), (s) => fill(s, fire(s)), (s) => fill(s, FLANKS.map((side) => ({ do: 'raise', side }))), (s) => fill(s, [{ do: 'close' }, ...fire(s)])]
    for (const p of players) expect(crewed(crew, p).over).toMatchObject({ landed: false })
  })
  it('can still be landed under by a crew at the right stations, and they make it easier', () => {
    expect(resume(PICKET, read('close+raise:bow+fire:engines / close+raise:bow+fire:engines'), FIT).ship.over).toEqual({ landed: true })
    const random = (crew: Crewed | undefined) => { let n = 0; for (let i = 0; i < 60; i += 1) if (crewed(crew, (s) => { const all = ordersOf(s); return all[Math.floor(roll('ship', s.round, 'p', 'c', i) * all.length)]! }).over!.landed) n += 1; return n }
    expect(random(FIT)).toBeGreaterThanOrEqual(random(undefined))
  }, 60_000)
})

describe('a sortie in the save, and the board below it', () => {
  const world = { random: () => () => 0.37, bond: (her: string) => viewBond(her, { tier: null, bar: 0 }) } as unknown as World
  const who = { helm: 'h1', guns: 'h2', shields: 'h3', engineering: 'h4' } as const
  const apply = (s: RpgState, c: RpgCommand) => rpg.apply(s, c, world).state
  const flown = (line: string) => read(line).reduce((s, orders) => apply(s, { type: 'rpg/sail', orders }), apply(rpg.start(world), { type: 'rpg/embark', picket: 'picket', who, crew: FIT }))
  it('is four at the stations, and its rounds, which play it back', () => {
    expect(() => apply(rpg.start(world), { type: 'rpg/embark', picket: 'picket', who: { helm: 'h1', guns: 'h1', shields: 'h3', engineering: 'h4' }, crew: FIT })).toThrow('A station each')
    const s = flown('close+raise:bow+fire:engines')
    expect(s.sortie).toMatchObject({ picket: 'picket', rounds: [[expect.anything(), expect.anything(), expect.anything()]], rewinds: 0 })
    expect(reopenSortie(s.sortie!).ship.round).toBe(2)
    expect(apply(s, { type: 'rpg/sail-back', to: 0 }).sortie).toMatchObject({ rounds: [], rewinds: 1 })
    expect(() => apply(s, { type: 'rpg/land' })).toThrow('isn’t over')
  })
  it('lands, and the dry lock below is fought under it once, without what was broken', () => {
    const down = apply(flown('close+raise:bow+fire:engines / close+raise:bow+fire:engines'), { type: 'rpg/land', site: 'ledge' })
    expect(down.sortie).toBeUndefined()
    expect(down.approach).toEqual({ below: 'dry-lock', approach: { broken: ['engines'], low: false, quick: true, hard: false, site: 'ledge' } })
    const begun = apply(down, { type: 'rpg/begin', encounter: 'dry-lock', party: ['a', 'b', 'c', 'd', 'e'] })
    expect([begun.fight?.approach, begun.approach]).toEqual([down.approach!.approach, undefined])
    expect(reopen(begun.fight!).state.mission.units.find((u) => u.id === 'lieutenant')!.retreats).toBeUndefined()
  })
  it('goes down anyway after a sortie that never got there: everything mended, one Order, no Charge', () => {
    let s = apply(rpg.start(world), { type: 'rpg/embark', picket: 'picket', who, crew: FIT })
    while (!reopenSortie(s.sortie!).ship.over) s = apply(s, { type: 'rpg/sail', orders: [] })
    expect(() => apply(s, { type: 'rpg/land' })).toThrow('never got there')
    expect(apply(s, { type: 'rpg/land', anyway: true }).approach).toEqual({ below: 'dry-lock', approach: ANYWAY })
  })
})
