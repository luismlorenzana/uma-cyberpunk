// The bridge and the bonds (docs/bridge.md, "Her perks at her station" and "What it takes, and what comes back"): what's lit between
// you and whoever's at a station does something there, and a sortie spends Morale and reports back like a ground fight.
import { viewBond, type World } from '@luismlorenzana/uma-engine'
import { describe, expect, it } from 'vitest'
import { costOf, embark, FLANKS, launch, order, ordersOf, pairKey, PICKET, raisedOf, refused, reopenSortie, reroutedOf, rewindsOf, rpg, sail, SHIP_PARTS, shotOf, SORTIE_BAR, RESONANCE_BAR, spent, STATIONS, WARSHIPS, type Command, type Crewed, type Picket, type RpgCommand, type RpgState, type Ship, type StationPerks } from './index'
import { roll } from './rng'

const ALL_LIT: StationPerks = Object.fromEntries(STATIONS.map((at) => [at, { friend: true, trusted: true, dating: true, trueLove: true }]))
const FIT: Crewed = { helm: 'thruster', guns: 'launcher', shields: 'bulwark', engineering: 'med' }
const fill = (s: Ship, want: Command[]) => want.reduce<Command[]>((have, c) => (refused(s, [...have, c]) ? have : [...have, c]), [])
const fire = (s: Ship): Command[] => { const at = SHIP_PARTS.find((p) => s.hp[p] > 0); return at ? [{ do: 'fire', at }, { do: 'fire', at }] : [] }
const fly = (w: Picket, crew: Crewed | undefined, p: (s: Ship) => Command[]) => { let s = launch(w, crew, [], undefined, ALL_LIT); while (!s.over) s = sail(s, p(s)).ship; return s }

describe('her perk at her station', () => {
  it('Friend, “Got you”: the blow that would have sunk you leaves the hull at 1, once a sortie', () => {
    const brink = (lit: StationPerks) => ({ ...launch(PICKET, undefined, [], undefined, lit), hull: 3, shield: { port: 10, bow: 0, starboard: 10 } })
    const once = sail(brink({ shields: { friend: true } }), [])
    expect([once.ship.hull, once.ship.over, once.cues.some((c) => c.kind === 'held' && c.station === 'shields')]).toEqual([1, null, true])
    expect(sail({ ...once.ship, shield: { port: 10, bow: 0, starboard: 10 } }, []).ship.over).toEqual({ landed: false, why: 'hull' })
    expect(sail(brink({}), []).ship.over).toEqual({ landed: false, why: 'hull' })
  })
  it('Trusted: one more round to take back, whoever’s Trusted, wherever she is', () => {
    expect([rewindsOf(PICKET), rewindsOf(PICKET, { engineering: { trusted: true } }), rewindsOf(PICKET, { helm: { trusted: true }, guns: { trusted: true } })]).toEqual([PICKET.rewinds, PICKET.rewinds + 1, PICKET.rewinds + 1])
    let f = embark(PICKET, undefined, [], undefined, { guns: { trusted: true } })
    for (let i = 0; i < 2; i += 1) f = order(f, [])
    for (let i = 0; i <= PICKET.rewinds; i += 1) f = order(order(f, { rewind: 0 }), [])
    expect(f.rewinds).toBe(PICKET.rewinds + 1)
    expect(() => order(f, { rewind: 0 })).toThrow('No more rounds')
  })
  it('In step (Dating): what her station does is a point better, and at the helm a turn costs nothing', () => {
    const lit = (at: Parameters<typeof launch>[4]) => launch(PICKET, undefined, [], undefined, at), plain = launch(PICKET)
    expect(shotOf(lit({ guns: { dating: true } }), 0) - shotOf(plain, 0)).toBe(1)
    expect(raisedOf(lit({ shields: { dating: true } }), 0) - raisedOf(plain, 0)).toBe(1)
    expect(reroutedOf(lit({ engineering: { dating: true } })) - reroutedOf(plain)).toBe(1)
    expect([costOf({ do: 'turn', to: 'port' }, lit({ helm: { dating: true } })), lit({ helm: { dating: true } }).edge.holds]).toEqual([0, false])
  })
  it('True Love: the Captain calls her name, once a sortie, and her station’s orders cost nothing that round', () => {
    const s = launch(PICKET, undefined, [], undefined, { guns: { trueLove: true } }), round: Command[] = [{ do: 'call', station: 'guns' }, { do: 'fire', at: 'relay' }, { do: 'fire', at: 'relay' }]
    expect(refused(launch(PICKET), [{ do: 'call', station: 'guns' }])).toMatch('isn’t yours')
    expect([refused(s, round), spent(round, s), spent([...round, { do: 'close' }, { do: 'raise', side: 'bow' }, { do: 'raise', side: 'starboard' }, { do: 'flak' }], s)]).toEqual([null, 0, 4])
    expect(refused(sail(s, round).ship, [{ do: 'call', station: 'guns' }])).toMatch('this sortie')
  })
})

describe('with every perk lit at every station', () => {
  const players: [string, (s: Ship) => Command[]][] = [['does nothing', () => []], ['only closes in', (s) => fill(s, [{ do: 'close' }])], ['only fires', (s) => fill(s, fire(s))], ['only raises shields', (s) => fill(s, FLANKS.map((side) => ({ do: 'raise', side })))], ['closes in and fires', (s) => fill(s, [{ do: 'close' }, ...fire(s)])]]
  it.each([['the picket', PICKET], ['a keel ship', WARSHIPS[0]!]] as const)('still lets no one order win %s, with no crew and with the crew it’s made for', (_, w) => {
    for (const crew of [undefined, FIT]) for (const [name, p] of players) expect(fly(w, crew, p).over, `${name}, ${crew ? 'fit' : 'no crew'}`).toMatchObject({ landed: false })
  })
  // Random orders land the picket about one time in ten with nothing lit (docs/bridge.md). The best-bonded crew there is lands it under a
  // third of the time, and any one perk lit at every station under a fifth: a bond is worth something up there, and still no tapping wins.
  // Each flight lets the worker breathe, so a slow runner never holds up the test's own messages.
  const random = async (lit: StationPerks) => {
    let landed = 0
    for (let i = 0; i < 200; i += 1) {
      let s = launch(PICKET, undefined, [], undefined, lit)
      while (!s.over) { const all = ordersOf(s); s = sail(s, all[Math.floor(roll('ship', s.round, 'p', 'c', i) * all.length)]!).ship }
      if (s.over.landed) landed += 1
      await new Promise((r) => setImmediate(r))
    }
    return landed / 200
  }
  it('lands the picket under random orders under a third of the time with every perk lit', async () => { expect(await random(ALL_LIT)).toBeLessThan(1 / 3) }, 180_000)
  it.each(['friend', 'trusted', 'dating', 'trueLove'] as const)('lands it under a fifth of the time with %s lit at every station', async (p) => {
    expect(await random(Object.fromEntries(STATIONS.map((at) => [at, { [p]: true }])))).toBeLessThan(0.2)
  }, 180_000)
})

describe('a sortie in the save', () => {
  const bonds: Record<string, { tier: Parameters<typeof viewBond>[1]['tier']; bar: number }> = { h1: { tier: 'true-love', bar: 90 }, h2: { tier: 'friend', bar: 20 }, h3: { tier: null, bar: 0 }, h4: { tier: 'trusted', bar: 40 } }
  const world = { random: () => () => 0.37, bond: (her: string) => viewBond(her, bonds[her] ?? { tier: null, bar: 0 }) } as unknown as World
  const who = { helm: 'h1', guns: 'h2', shields: 'h3', engineering: 'h4' } as const
  const apply = (s: RpgState, c: RpgCommand) => rpg.apply(s, c, world)
  it('takes what’s lit at each station from Life, whatever the command says', () => {
    const s = apply(rpg.start(world), { type: 'rpg/embark', picket: 'picket', who, crew: FIT }).state
    expect(s.sortie!.perks).toEqual({ helm: { friend: true, trusted: true, dating: true, trueLove: true }, guns: { friend: true }, engineering: { friend: true, trusted: true } })
  })
  it('says in its report what the women at the galley’s table shared, for those of them who flew (docs/ship.md, "The ship’s stores")', () => {
    let s = apply(rpg.start(world), { type: 'rpg/embark', picket: 'picket', who, crew: FIT, rooms: ['fed'], table: ['h1', 'h3', 'x9'] }).state
    expect(s.sortie!.table).toEqual(['h1', 'h3', 'x9'])
    for (let i = 0; i < 2; i += 1) s = apply(s, { type: 'rpg/sail', orders: [{ do: 'close' }, { do: 'raise', side: 'bow' }, { do: 'fire', at: 'engines' }] }).state
    const { events } = apply(s, { type: 'rpg/land' })
    const moments = (events![0] as { report: { moments: { kind: string; by: string; whom?: string }[] } }).report.moments.filter((m) => m.kind === 'table')
    expect(moments).toEqual([{ kind: 'table', by: 'h1', whom: 'h3' }, { kind: 'table', by: 'h3', whom: 'h1' }])
  })
  it('spends a short mission’s Morale from each of the four, 20 more for a name called, and reports back like a ground fight', () => {
    let s = apply(rpg.start(world), { type: 'rpg/embark', picket: 'picket', who, crew: FIT }).state
    const rounds: Command[][] = [[{ do: 'call', station: 'helm' }, { do: 'close' }, { do: 'raise', side: 'bow' }, { do: 'fire', at: 'engines' }], [{ do: 'close' }, { do: 'raise', side: 'bow' }, { do: 'fire', at: 'engines' }]]
    for (const orders of rounds) s = apply(s, { type: 'rpg/sail', orders }).state
    expect(reopenSortie(s.sortie!).ship.over).toMatchObject({ landed: true })
    const { state, events } = apply(s, { type: 'rpg/land' })
    expect(events).toMatchObject([{ type: 'battle/done', report: { encounter: 'picket', won: true, fought: ['h1', 'h2', 'h3', 'h4'], barSpent: { h1: SORTIE_BAR + RESONANCE_BAR, h2: SORTIE_BAR, h3: SORTIE_BAR, h4: SORTIE_BAR }, found: [] } }])
    expect((events![0] as { report: { moments: unknown[] } }).report.moments).toContainEqual({ kind: 'resonance', by: 'h1' })
    // A mission together for each two of the four, so partners grow; the crew's level is the ground's.
    expect([state.crew!.together[pairKey('h1', 'h4')], state.crew!.missions]).toEqual([1, 0])
    // And half a mission each in her own job, as anybody on the ship earns: half of a mission in her own role, which is 1.5.
    expect(state.crew!.practice).toEqual({ h1: { thruster: 0.75 }, h2: { launcher: 0.75 }, h3: { bulwark: 0.75 }, h4: { med: 0.75 } })
  })
})
