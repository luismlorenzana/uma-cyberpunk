// The capitals' keel ships (docs/bridge.md, "Keel ships"), who's at a station by her stats, and the Operation's repair stop: each
// capital's sortie is flown before its Herald, and what's left of her ship is over the board below.
import { describe, expect, it } from 'vitest'
import { viewBond, type World } from '@luismlorenzana/uma-engine'
import { ANYWAY, approachOf, below, CROSSING, edgeOf, FLANKS, kindOf, launch, MISSIONS, ordersOf, PICKET, PICKETS, refused, repaired, resume, rpg, sail, SHIP, SHIP_PARTS, SYSTEMS, WARSHIPS, type Command, type Crewed, type Picket, type RpgCommand, type RpgState, type Ship } from './index'
import { PLAIN_STATS } from './sheet'
import { roll } from './rng'

/** `close+fire:keel / mend:guns`: a round's orders, and the next's. */
const read = (line: string): Command[][] => line.split(' / ').map((r) => r.split('+').filter(Boolean).map((c) => { const [k, v] = c.split(':'); return (k === 'fire' ? { do: k, at: v } : k === 'raise' ? { do: k, side: v } : k === 'turn' ? { do: k, to: v } : k === 'mend' ? { do: k, station: v } : { do: k }) as Command }))
const fill = (s: Ship, want: Command[]) => want.reduce<Command[]>((have, c) => (refused(s, [...have, c]) ? have : [...have, c]), [])
const fire = (s: Ship): Command[] => { const at = SHIP_PARTS.find((p) => s.hp[p] > 0); return at ? [{ do: 'fire', at }, { do: 'fire', at }] : [] }
const FIT: Crewed = { helm: 'thruster', guns: 'launcher', shields: 'bulwark', engineering: 'med' }
/** Somebody at every station, and nobody where she's made for: each runs it as it is. */
const AS_IT_IS: Crewed = { helm: 'launcher', guns: 'thruster', shields: 'deck', engineering: 'bulwark' }
const keel: Command[] = [{ do: 'fire', at: 'keel' }, { do: 'fire', at: 'keel' }]
const fly = (w: Picket, p: (s: Ship) => Command[]) => { let s = launch(w); while (!s.over) s = sail(s, p(s)).ship; return s }
/** Three ways under each, found by the search (`waysUnder`): different ways of landing, or different parts of hers broken on the way.
 * Each ship's people have their own way up here (docs/bridge.md, "Their ways"), so none of them is one solved puzzle. */
const WAYS_UNDER: Readonly<Record<string, readonly [string, string, string]>> = {
  'warship-arclight': ['reroute+close+raise:starboard / mend:helm+close+fire:guns+fire:guns / flak+fire:tail+fire:tail / flak+fire:keel+fire:keel / mend:shields+fire:keel+fire:keel', 'reroute+close+raise:starboard / mend:helm+close+fire:guns+fire:guns / flak+fire:tail+fire:tail / flak+fire:engines+fire:engines / mend:shields+fire:hangar+fire:hangar / ', 'reroute+close+raise:starboard / mend:helm+close+fire:guns+fire:guns / flak+fire:tail+fire:tail / flak+fire:engines+fire:engines / mend:shields+fire:hangar+fire:hangar / turn:port+fire:relay+fire:relay'],
  'warship-nacre': ['reroute+raise:port+raise:bow+raise:starboard / close+raise:bow+fire:relay+fire:relay / turn:port+close+raise:bow+flak / raise:starboard+fire:guns+fire:guns / turn:bow+fire:tail+fire:tail', 'reroute+turn:port+raise:port+raise:bow / close+raise:port+fire:relay+fire:relay / close+raise:port+raise:bow+flak / mend:guns+fire:guns+fire:guns / raise:starboard+fire:engines+fire:engines / turn:bow+fire:tail+fire:tail', 'reroute+turn:port+raise:port+raise:bow / close+raise:port+fire:relay+fire:relay / close+raise:port+raise:bow+flak / mend:guns+fire:guns+fire:guns / raise:starboard+fire:hangar+fire:hangar / turn:bow+fire:tail+fire:tail'],
  'warship-cindervale': ['raise:bow+fire:relay+fire:relay / turn:port+raise:port+raise:bow+raise:starboard / turn:starboard+raise:port+raise:bow+raise:starboard+flak / turn:bow+raise:bow+raise:starboard+fire:relay / raise:bow+raise:starboard+flak+fire:relay / ', 'raise:port+raise:bow+raise:starboard+fire:guns / turn:port+raise:bow+raise:starboard+fire:guns / turn:starboard+raise:port+flak+fire:guns / raise:starboard+fire:guns+fire:guns / mend:shields+close+raise:starboard+flak / mend:shields+fire:relay+fire:relay', 'raise:port+raise:bow+raise:starboard+fire:guns / turn:port+raise:bow+raise:starboard+fire:guns / turn:starboard+raise:port+flak+fire:guns / raise:starboard+fire:guns+fire:guns / mend:shields+close+raise:starboard+flak / '],
  'warship-far-meridian': ['reroute+close+raise:bow / close+raise:starboard+fire:guns+fire:guns / turn:port+fire:tail+fire:tail', 'reroute+close+raise:bow / reroute+turn:port+raise:port+raise:bow+raise:starboard+flak / close+raise:starboard+fire:guns+fire:guns / raise:starboard+fire:engines+fire:engines / turn:bow+fire:tail+fire:tail', 'reroute+close+raise:bow / reroute+turn:port+raise:port+raise:bow+raise:starboard+flak / close+raise:starboard+fire:guns+fire:guns / raise:starboard+fire:relay+fire:relay / raise:starboard+fire:engines+fire:engines / turn:bow+fire:tail+fire:tail'],
  'warship-virelai': ['reroute+turn:starboard+raise:port+raise:bow / reroute+close+raise:port+raise:bow+raise:starboard / close+flak+fire:guns+fire:guns / raise:starboard+fire:keel+fire:keel / mend:shields+fire:keel+fire:keel', 'reroute+turn:starboard+raise:port+raise:bow / reroute+close+raise:port+raise:bow+raise:starboard / close+flak+fire:guns+fire:guns / flak+fire:tail+fire:tail / turn:port+fire:engines+fire:engines / ', 'reroute+turn:starboard+raise:port+raise:bow / reroute+close+raise:port+raise:bow+raise:starboard / close+flak+fire:guns+fire:guns / flak+fire:tail+fire:tail / turn:port+fire:engines+fire:engines / turn:bow+fire:relay+fire:relay'],
  crossing: ['reroute+close+raise:bow / close+raise:starboard+fire:guns+fire:guns / turn:port+fire:tail+fire:tail', 'reroute+close+raise:bow / close+raise:starboard+fire:guns+fire:guns / close+raise:starboard+fire:relay / turn:port+fire:tail+fire:tail', 'reroute+close+raise:bow / turn:port+close+fire:guns+fire:relay / mend:helm+raise:starboard+flak+fire:guns / flak+fire:engines+fire:engines / turn:bow+fire:tail+fire:tail'],
}

describe.each([...WARSHIPS, CROSSING].map((w) => [w.id, w] as const))('%s', (id, w) => {
  it('flies over its board, and something of yours is out there too: one of the canon’s six cues', () => {
    expect(PICKETS[id]).toEqual({ picket: w, below: w.keel ? id.replace('warship-', 'capital-') : 'the-gate' })
    expect(w.ward).toMatchObject({ cue: expect.any(String), hp: expect.any(Number) })
  })
  it('is landed under three ways, each the cue’s: what you’re protecting got through, she can’t hurt it any more, or her keel broke', () => {
    const kinds = WAYS_UNDER[id]!.map((line) => {
      const { ship } = resume(w, read(line))
      expect(ship.over).toMatchObject({ landed: true })
      expect([ship.hull > 0, ship.ward > 0]).toEqual([true, true])
      if (w.ward!.rule === 'guns') expect([ship.hp.guns, ship.hp.tail]).toEqual([0, 0])
      else expect(ship.over!.landed && (ship.over!.sunk || ship.round === w.rounds)).toBe(true)
      return kindOf(ship)
    })
    expect(new Set(kinds).size).toBe(3)
  })
  it.each([
    ['does nothing', () => []], ['only closes in', (s: Ship) => fill(s, [{ do: 'close' }])], ['only fires', (s: Ship) => fill(s, fire(s))],
    ['only raises shields', (s: Ship) => fill(s, FLANKS.map((side) => ({ do: 'raise', side })))], ['closes in and fires', (s: Ship) => fill(s, [{ do: 'close' }, ...fire(s)])],
    ['only fires at her keel', (s: Ship) => fill(s, keel)], ['closes in and fires at her keel', (s: Ship) => fill(s, [{ do: 'close' }, ...keel])],
    ['closes in, raises the side she shows, and fires at her keel', (s: Ship) => fill(s, [{ do: 'close' }, keel[0]!, { do: 'raise', side: s.showing }, keel[1]!])],
  ] as const)('is never landed under by someone who %s', (_, p) => { expect(fly(w, p).over).toMatchObject({ landed: false }) })
  it('is all but never landed under by random orders: under one flight in fifty (docs/bridge.md)', () => {
    let landed = 0
    for (let i = 0; i < 200; i += 1) if (fly(w, (s) => { const all = ordersOf(s); return all[Math.floor(roll('ship', s.round, 'p', 'c', i) * all.length)]! }).over!.landed) landed += 1
    expect(landed / 200).toBeLessThan(0.02)
  }, 60_000)
})

describe('a keel', () => {
  it('is only a keel ship’s: a picket runs before it matters', () => {
    expect(refused(launch(PICKET), [{ do: 'fire', at: 'keel' }])).toMatch('keel')
    expect(launch(PICKET).keel).toBe(0)
  })
  it('makes each capital’s sortie her own', () => {
    expect(new Set(WARSHIPS.map((w) => JSON.stringify([w.keel, w.guns, w.launches, w.ward]))).size).toBe(SYSTEMS.length)
    expect(new Set([...WARSHIPS, CROSSING].map((w) => w.ward!.cue)).size).toBe(6)
  })
  it('stays and fights: alongside isn’t aboard while her keel holds, and when it breaks you’re aboard as she goes down', () => {
    const w = WARSHIPS[0]!, alongside = { ...launch(w), reach: 2 }
    expect(sail(alongside, []).ship.over).toBeNull()
    const { ship } = sail({ ...alongside, keel: 1 }, [{ do: 'fire', at: 'keel' }])
    expect(ship.over).toEqual({ landed: true, sunk: true })
    // Going down with her, she does nothing below at all.
    expect(approachOf(ship).broken).toEqual([...SHIP_PARTS])
    expect(w.runs).toEqual([])
  })
})

describe('what you’re protecting', () => {
  const w = CROSSING
  it('takes whatever gets through your starboard shield, and every fighter’s strafe, and not your hull', () => {
    const bare = { ...launch(w), shield: { port: 10, bow: 10, starboard: 0 }, fighters: 1 }
    const { ship, cues } = sail(bare, [])
    expect([ship.hull, ship.ward < w.ward!.hp]).toEqual([bare.hull - cues.filter((c) => c.kind === 'taken' && !c.ward).reduce((n, c) => n + (c.kind === 'taken' ? c.through : 0), 0), true])
    expect(cues.filter((c) => c.kind === 'taken' && c.ward).map((c) => (c.kind === 'taken' ? c.from : null)).sort()).toEqual(['fighters', 'tail'])
  })
  it('is lost when it’s gone, and so is the sortie', () => { expect(sail({ ...launch(w), ward: 1, shield: { port: 10, bow: 10, starboard: 0 } }, []).ship.over).toEqual({ landed: false, why: 'ward' }) })
  it('keeps you from going alongside a picket and landing before it’s safe', () => { expect(sail({ ...launch(w), reach: 1 }, [{ do: 'close' }]).ship.over).toBeNull() })
  it('holds to the last round on a holding cue, and that’s the landing', () => {
    const hold = WARSHIPS.find((x) => x.ward!.rule === 'hold')!, last = { ...launch(hold), round: hold.rounds, shield: { port: 99, bow: 99, starboard: 99 } }
    expect(sail(last, []).ship.over).toEqual({ landed: true })
  })
})

describe('the crossing, covered', () => {
  const m = MISSIONS['the-gate']!
  it('is over the gate: break her guns, and the lock’s fought without her shells', () => {
    const { ship } = resume(CROSSING, read(WAYS_UNDER['crossing']![0])), under = below(m, approachOf(ship))
    expect(under.changes?.some((c) => c.id === 'landing' || c.id === 'lock-shells')).toBe(false)
    expect(below(m, ANYWAY).changes!.map((c) => c.id)).toEqual(['landing', 'landing-2', 'lock-shells'])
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
    // Behind a bow she's just had raised, and only then: a helm that can't be knocked out lets closing in win (#340).
    const bare = (stats: Parameters<typeof launch>[3], raise: boolean) => sail({ ...launch(PICKET, undefined, [], stats), shield: { port: 10, bow: 0, starboard: 10 } }, raise ? [{ do: 'raise', side: 'bow' }] : []).ship.out
    const bow = (stats: Parameters<typeof launch>[3]) => sail({ ...launch(PICKET, undefined, [], stats), reach: 2, shield: { port: 10, bow: 0, starboard: 10 } }, [{ do: 'raise', side: 'bow' }]).ship.out
    expect([bare(undefined, false), bare({ helm: brave }, false)]).toEqual([['helm'], ['helm']])
    expect([bow(undefined), bow({ helm: brave })]).toEqual([['helm'], []])
  })
})

describe('an Operation’s repair stop', () => {
  const world = { random: () => () => 0.37, bond: (her: string) => viewBond(her, { tier: null, bar: 0 }) } as unknown as World
  const who = { helm: 'h1', guns: 'h2', shields: 'h3', engineering: 'h4' } as const
  const apply = (s: RpgState, c: RpgCommand) => rpg.apply(s, c, world).state
  const landed = (id: string, line: string) => apply(read(line).reduce((s, orders) => apply(s, { type: 'rpg/sail', orders }), apply(rpg.start(world), { type: 'rpg/embark', picket: id, who, crew: AS_IT_IS, stats: { guns: { ...PLAIN_STATS } } })), { type: 'rpg/land' })
  it('mends the hull, so there’s no Order lost, and costs the time that made it early; once', () => {
    const down = landed('warship-cindervale', WAYS_UNDER['warship-cindervale']![1]), was = down.approach!.approach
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
