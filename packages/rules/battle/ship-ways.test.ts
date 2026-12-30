// Ship combat that changes (docs/bridge.md, "Their ways" and "A plan that answers"): each keel ship fights her capital's people's way, the
// third act's picket her own, every ship's plan answers what you break, and no one order wins whatever a crew brings (#340).
import { describe, expect, it } from 'vitest'
import { CROSSING, FLANKS, launch, PICKET, PLAIN_STATS, refused, sail, SHIP_PARTS, STATIONS, threats, WARSHIPS, WAYS, type Command, type Crewed, type Picket, type Ship, type StationPerks, type StationStats } from './index'
import type { Room } from './difficulty'

const ship = (way: Picket['way'], more: Partial<Ship> = {}): Ship => ({ ...launch({ ...PICKET, way }), ...more })
const guns = (s: Ship) => threats(s).flatMap((t) => (t.kind === 'gun' ? [[t.part, t.side]] : []))

describe('their ways', () => {
  it('gives each keel ship her capital’s people’s way, and the third act’s picket her own', () => {
    expect(WARSHIPS.map((w) => w.way)).toEqual(WARSHIPS.map((w) => WAYS[`${w.id.replace('warship-', '')}.inner`]))
    expect([PICKET.way, CROSSING.way]).toEqual([undefined, 'unseen'])
  })
  it('seal: she jams the side she’s looking at, so it can’t be raised this round while her bow guns are there', () => {
    expect(refused(ship('seal'), [{ do: 'raise', side: 'bow' }])).toMatch('jammed')
    expect(refused(ship('seal'), [{ do: 'raise', side: 'port' }])).toBeNull()
    expect(refused(ship('seal', { hp: { ...PICKET.hp, guns: 0 } }), [{ do: 'raise', side: 'bow' }])).toBeNull()
  })
  it('decoy: the first shot at each part lands on a decoy, while her relay’s there to throw them', () => {
    const one: Command[] = [{ do: 'fire', at: 'engines' }], s = ship('decoy')
    const first = sail(s, one)
    expect([first.ship.hp.engines, first.cues.some((c) => c.kind === 'decoy')]).toEqual([PICKET.hp.engines, true])
    expect(sail({ ...first.ship, over: null }, one).ship.hp.engines).toBeLessThan(PICKET.hp.engines)
    expect(sail(ship('decoy', { hp: { ...PICKET.hp, relay: 0 } }), one).ship.hp.engines).toBeLessThan(PICKET.hp.engines)
  })
  it('shrug: whatever would break first stays at 1, once', () => {
    const s = ship('shrug', { hp: { ...PICKET.hp, relay: 3 } }), once = sail(s, [{ do: 'fire', at: 'relay' }])
    expect([once.ship.hp.relay, once.cues.some((c) => c.kind === 'shrugged')]).toEqual([1, true])
    expect(sail({ ...once.ship, hp: { ...once.ship.hp, engines: 3 } }, [{ do: 'fire', at: 'engines' }]).ship.hp.engines).toBe(0)
  })
  it('freeze: a station she knocks out can’t be mended next round', () => {
    const out = sail(ship('freeze', { shield: { port: 10, bow: 0, starboard: 10 } }), [])
    expect(out.ship.out).toContain('helm')
    expect(refused(out.ship, [{ do: 'mend', station: 'helm' }])).toMatch('frozen')
    expect(refused({ ...out.ship, round: out.ship.round + 1 }, [{ do: 'mend', station: 'helm' }])).toBeNull()
  })
  it('unlit: her bow guns come in on the flank you aren’t showing, the side before it', () => {
    expect(guns(ship(undefined))).toEqual([['guns', 'bow'], ['tail', 'starboard']])
    expect(guns(ship('unlit'))).toEqual([['guns', 'port'], ['tail', 'starboard']])
  })
  it('unseen: there’s no firing at her from far', () => {
    expect(refused(ship('unseen'), [{ do: 'fire', at: 'relay' }])).toMatch('see her')
    expect(refused(ship('unseen', { reach: 1 }), [{ do: 'fire', at: 'relay' }])).toBeNull()
  })
})

describe('a plan that answers', () => {
  it('turns her stern guns on the side you show once her bow guns are gone, in the round they go', () => {
    expect(guns(ship(undefined, { hp: { ...PICKET.hp, guns: 0 } }))).toEqual([['tail', 'bow']])
    const s = ship(undefined, { hp: { ...PICKET.hp, guns: 1 } }), { cues } = sail(s, [{ do: 'fire', at: 'guns' }])
    expect(cues.flatMap((c) => (c.kind === 'taken' && c.from === 'tail' ? [c.side] : []))).toEqual(['bow'])
  })
})

describe('no one order wins, whatever the crew brings (#340)', () => {
  const fill = (s: Ship, want: Command[]) => want.reduce<Command[]>((have, c) => (refused(s, [...have, c]) ? have : [...have, c]), [])
  const fire = (s: Ship): Command[] => { const at = SHIP_PARTS.find((p) => s.hp[p] > 0); return at ? [{ do: 'fire', at }, { do: 'fire', at }] : [] }
  const players: [string, (s: Ship) => Command[]][] = [['does nothing', () => []], ['only closes in', (s) => fill(s, [{ do: 'close' }])], ['only fires', (s) => fill(s, fire(s))], ['only raises shields', (s) => fill(s, FLANKS.map((side) => ({ do: 'raise', side })))], ['closes in and fires', (s) => fill(s, [{ do: 'close' }, ...fire(s)])]]
  const FIT: Crewed = { helm: 'thruster', guns: 'launcher', shields: 'bulwark', engineering: 'deck' }
  const one = (at: keyof StationStats, k: keyof typeof PLAIN_STATS): StationStats => ({ [at]: { ...PLAIN_STATS, [k]: 5 } })
  const perk = (p: 'friend' | 'trusted' | 'dating' | 'trueLove'): StationPerks => Object.fromEntries(STATIONS.map((at) => [at, { [p]: true }]))
  // Any one thing a crew brings, on its own and with the crew each station's made for. A crew at its best at every station at once
  // can take a keel ship by firing at her guns and nothing else, which is two cues' own goal: that's what building it is for.
  const BONUSES: [string, readonly Room[], StationStats | undefined, StationPerks][] = [
    ['a brave helm', [], one('helm', 'guts'), {}], ['strong guns', [], one('guns', 'power'), {}], ['lasting shields', [], one('shields', 'stamina'), {}], ['a quick engineer', [], one('engineering', 'wit'), {}],
    ...(['friend', 'trusted', 'dating', 'trueLove'] as const).map((p): [string, readonly Room[], StationStats | undefined, StationPerks] => [`${p} lit everywhere`, [], undefined, perk(p)]),
  ]
  // A keel ship is flown before her capital, so before the Reactor (it comes with the fifth capital freed). With the crew each station's
  // made for, the two cues won by breaking her guns fall to closing in and firing at them, their own goal (docs/bridge.md), so a keel
  // ship's held to every one thing a crew brings without it.
  const CREWS = (keeled: boolean): [string, Crewed | undefined, readonly Room[], StationStats | undefined, StationPerks][] => [
    ...[...BONUSES, ...(keeled ? [] : [['the Reactor', ['reactor'], undefined, {}] as [string, readonly Room[], StationStats | undefined, StationPerks]])].flatMap(([name, rooms, stats, perks]): [string, Crewed | undefined, readonly Room[], StationStats | undefined, StationPerks][] => [[name, undefined, rooms, stats, perks], ...(keeled ? [] : [[`${name} and the crew it’s made for`, FIT, rooms, stats, perks] as [string, Crewed | undefined, readonly Room[], StationStats | undefined, StationPerks]])]),
  ]
  it.each([PICKET, CROSSING, ...WARSHIPS].map((w) => [w.id, w] as const))('%s', (_, w) => {
    for (const [crewName, crew, rooms, stats, perks] of CREWS(!!w.keel)) for (const [name, p] of players) {
      let s = launch(w, crew, rooms, stats, perks)
      while (!s.over) s = sail(s, p(s)).ship
      expect(s.over, `${name}, with ${crewName}`).toMatchObject({ landed: false })
    }
  })
})
