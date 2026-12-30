// The capitals' keel ships (docs/bridge.md, "Keel ships"), who's at a station by her stats, and the Operation's repair stop: each
// capital's sortie is flown before its Herald, and what's left of her ship is over the board below.
import { describe, expect, it } from 'vitest'
import { viewBond, type World } from '@luismlorenzana/uma-engine'
import { ANYWAY, approachOf, below, edgeOf, FLANKS, launch, MISSIONS, ordersOf, PICKET, PICKETS, refused, repaired, resume, rpg, sail, SHIP, SHIP_PARTS, SYSTEMS, WARSHIPS, type Command, type Crewed, type Picket, type RpgCommand, type RpgState, type Ship } from './index'
import { PLAIN_STATS } from './sheet'
import { roll } from './rng'

/** `close+fire:keel / mend:guns`: a round's orders, and the next's. */
const read = (line: string): Command[][] => line.split(' / ').map((r) => r.split('+').filter(Boolean).map((c) => { const [k, v] = c.split(':'); return (k === 'fire' ? { do: k, at: v } : k === 'raise' ? { do: k, side: v } : k === 'turn' ? { do: k, to: v } : k === 'mend' ? { do: k, station: v } : { do: k }) as Command }))
const fill = (s: Ship, want: Command[]) => want.reduce<Command[]>((have, c) => (refused(s, [...have, c]) ? have : [...have, c]), [])
const fire = (s: Ship): Command[] => { const at = SHIP_PARTS.find((p) => s.hp[p] > 0); return at ? [{ do: 'fire', at }, { do: 'fire', at }] : [] }
const FIT: Crewed = { helm: 'thruster', guns: 'launcher', shields: 'bulwark', engineering: 'med' }
const keel: Command[] = [{ do: 'fire', at: 'keel' }, { do: 'fire', at: 'keel' }]
const fly = (w: Picket, p: (s: Ship) => Command[]) => { let s = launch(w); while (!s.over) s = sail(s, p(s)).ship; return s }
/** A way under each, found by looking through a hundred and twenty ways a round. */
const WAYS_UNDER: Readonly<Record<string, string>> = {
  'warship-arclight': 'raise:bow+fire:keel+fire:keel / reroute+raise:bow+raise:starboard+flak / turn:port+close+fire:keel+fire:keel / mend:guns+fire:keel+fire:keel',
  'warship-nacre': 'reroute+raise:bow+fire:keel / close+raise:bow+raise:starboard+flak+fire:keel / turn:port+fire:keel+fire:keel / mend:guns+fire:keel+fire:keel',
  'warship-cindervale': 'reroute+raise:bow+fire:keel / turn:port+close+fire:keel+fire:keel / mend:guns+fire:keel+fire:keel',
  'warship-far-meridian': 'close+raise:bow+fire:keel / turn:port+raise:port+raise:bow+fire:keel / raise:port+fire:keel+fire:keel / mend:guns+fire:keel+fire:keel',
  'warship-virelai': 'reroute+close+raise:bow / turn:port+close+fire:keel+fire:keel / mend:guns+fire:keel+fire:keel',
}

describe.each(WARSHIPS.map((w) => [w.id, w] as const))('%s', (id, w) => {
  it('flies over its capital, and the Herald’s fought under it', () => { expect(PICKETS[id]).toEqual({ picket: w, below: id.replace('warship-', 'capital-') }) })
  it.each([
    ['does nothing', () => []], ['only closes in', (s: Ship) => fill(s, [{ do: 'close' }])], ['only fires', (s: Ship) => fill(s, fire(s))],
    ['only raises shields', (s: Ship) => fill(s, FLANKS.map((side) => ({ do: 'raise', side })))], ['closes in and fires', (s: Ship) => fill(s, [{ do: 'close' }, ...fire(s)])],
    ['only fires at her keel', (s: Ship) => fill(s, keel)], ['closes in and fires at her keel', (s: Ship) => fill(s, [{ do: 'close' }, ...keel])],
    ['closes in, raises the side she shows, and fires at her keel', (s: Ship) => fill(s, [{ do: 'close' }, keel[0]!, { do: 'raise', side: s.showing }, keel[1]!])],
  ] as const)('is never landed under by someone who %s', (_, p) => { expect(fly(w, p).over).toMatchObject({ landed: false }) })
  it('stays and fights: alongside isn’t aboard while her keel holds, and breaking it is', () => {
    const { ship } = resume(w, read(WAYS_UNDER[id]!))
    expect(ship.over).toEqual({ landed: true, sunk: true })
    expect([ship.keel, ship.hull > 0]).toEqual([0, true])
    // Going down with her, she does nothing below at all.
    expect(approachOf(ship).broken).toEqual([...SHIP_PARTS])
    expect(w.runs).toEqual([])
  })
  it('is hardly ever landed under by random orders', () => {
    let landed = 0
    for (let i = 0; i < 40; i += 1) if (fly(w, (s) => { const all = ordersOf(s); return all[Math.floor(roll('ship', s.round, 'p', 'c', i) * all.length)]! }).over!.landed) landed += 1
    expect(landed / 40).toBeLessThan(0.2)
  }, 60_000)
})

describe('a keel', () => {
  it('is only a keel ship’s: a picket runs before it matters', () => {
    expect(refused(launch(PICKET), [{ do: 'fire', at: 'keel' }])).toMatch('keel')
    expect(launch(PICKET).keel).toBe(0)
  })
  it('makes each capital’s sortie her own', () => {
    expect(new Set(WARSHIPS.map((w) => JSON.stringify([w.keel, w.guns, w.launches]))).size).toBe(SYSTEMS.length)
  })
})

describe('who she is, at her station', () => {
  const strong = { ...PLAIN_STATS, power: 5, speed: 1 }, lasting = { ...PLAIN_STATS, stamina: 5, speed: 1 }, quick = { ...PLAIN_STATS, wit: 5, speed: 1 }, brave = { ...PLAIN_STATS, guts: 4, speed: 2 }
  it('counts by one of her stats: the guns by Power, the shields by Stamina, engineering by Wit, and the helm by Guts', () => {
    expect(edgeOf({ guns: strong, shields: lasting, engineering: quick, helm: brave })).toEqual({ guns: 2, shields: 2, reroute: 1, holds: true })
    expect(edgeOf()).toEqual({ guns: 0, shields: 0, reroute: 0, holds: false })
    expect(edgeOf({ guns: { ...PLAIN_STATS, power: 1, wit: 5 } }).guns).toBe(-2)
  })
  it('hits harder, raises further, finds more Power and holds the helm', () => {
    const shot = (stats?: Parameters<typeof launch>[3]) => sail(launch(PICKET, undefined, [], stats), [{ do: 'fire', at: 'guns' }]).cues.find((c) => c.kind === 'shot')
    expect([shot()?.amount, shot({ guns: strong })?.amount]).toEqual([SHIP.ours[0], SHIP.ours[0]! + 2])
    const raised = (stats?: Parameters<typeof launch>[3]) => sail(launch(PICKET, undefined, [], stats), [{ do: 'raise', side: 'port' }]).ship.shield.port
    expect(raised({ shields: lasting }) - raised()).toBe(2)
    const after = (stats?: Parameters<typeof launch>[3]) => sail(launch(PICKET, undefined, [], stats), [{ do: 'reroute' }]).ship.power
    expect(after({ engineering: quick }) - after()).toBe(1)
    // Nothing on the bow, so the first shot gets through to whoever's behind it.
    const bare = (stats?: Parameters<typeof launch>[3]) => sail({ ...launch(PICKET, undefined, [], stats), shield: { port: 10, bow: 0, starboard: 10 } }, []).ship.out
    expect([bare(), bare({ helm: brave })]).toEqual([['helm'], []])
  })
})

describe('an Operation’s repair stop', () => {
  const world = { random: () => () => 0.37, bond: (her: string) => viewBond(her, { tier: null, bar: 0 }) } as unknown as World
  const who = { helm: 'h1', guns: 'h2', shields: 'h3', engineering: 'h4' } as const
  const apply = (s: RpgState, c: RpgCommand) => rpg.apply(s, c, world).state
  const landed = (id: string, line: string) => apply(read(line).reduce((s, orders) => apply(s, { type: 'rpg/sail', orders }), apply(rpg.start(world), { type: 'rpg/embark', picket: id, who, crew: FIT, stats: { guns: { ...PLAIN_STATS } } })), { type: 'rpg/land' })
  it('mends the hull, so there’s no Order lost, and costs the time that made it early; once', () => {
    const down = landed('warship-cindervale', WAYS_UNDER['warship-cindervale']!), was = down.approach!.approach
    expect(down.approach!.below).toBe('capital-cindervale')
    const stopped = apply(down, { type: 'rpg/repair' })
    expect(stopped.approach!.approach).toEqual({ ...was, low: false, quick: false, repaired: true })
    expect(() => apply(stopped, { type: 'rpg/repair' })).toThrow('had your stop')
    expect(() => apply(rpg.start(world), { type: 'rpg/repair' })).toThrow('nothing between')
    expect(repaired(ANYWAY)).toMatchObject({ low: false, hard: true })
  })
  it('keeps who flew and her stats with the sortie, so it plays back the same', () => {
    const s = apply(rpg.start(world), { type: 'rpg/embark', picket: 'warship-virelai', who, crew: FIT, stats: { guns: { ...PLAIN_STATS, power: 5, speed: 1 } } })
    expect(s.sortie!.stats).toEqual({ guns: { ...PLAIN_STATS, power: 5, speed: 1 } })
  })
})

describe('a capital under her ship', () => {
  const m = MISSIONS['capital-nacre']!
  it('is fought as it is on foot, without a ship', () => { expect(m.units.some((u) => u.id.startsWith('turret'))).toBe(false) })
  it('has nothing of hers above it once she’s sunk, and all of it when you went down anyway', () => {
    const sunk = below(m, { broken: [...SHIP_PARTS], low: false, quick: false, hard: false }), anyway = below(m, ANYWAY)
    expect([sunk.units.some((u) => u.id.startsWith('turret')), sunk.units.some((u) => u.id === 'late-1'), sunk.changes?.length ?? 0]).toEqual([false, false, 0])
    expect([anyway.units.filter((u) => u.id.startsWith('turret')).length, anyway.units.some((u) => u.id === 'late-1'), anyway.changes!.map((c) => c.id), anyway.orders]).toEqual([2, true, ['landing', 'landing-2', 'way-in'], (m.orders ?? 0) - 1])
  })
})
