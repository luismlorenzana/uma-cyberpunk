// The bridge's promises (docs/rpg/definition.md §13): a plan you can read, parts worth choosing between, and no order that
// wins by being given over and over.
import { describe, expect, it } from 'vitest'
import { approachOf, below, embark, FLANKS, launch, lookAhead, MISSIONS, order, ordersOf, PICKET, prepare, refused, replay, resume, sail, SHIP, SHIP_PARTS, step, threats, unitOf, type Approach, type Command, type Ship, type ShipPart } from './index'
import { roll } from './rng'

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
  it('is hardly ever landed under by random orders', () => {
    let clean = 0
    for (let i = 0; i < 80; i += 1) if (fly((s) => { const all = ordersOf(s); return all[Math.floor(roll('ship', s.round, 'p', 'c', i) * all.length)]! }).over!.landed) clean += 1
    expect(clean / 80).toBeLessThan(0.35)
  }, 20_000)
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
