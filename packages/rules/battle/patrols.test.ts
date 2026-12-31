// Patrols (docs/bridge.md, "Patrols"): the deck's own sortie, flown again after its first, a new way each time and every second one with
// something of yours to protect; once a day, with no board below; and still no one order lands under any of them, while a plan does.
import { describe, expect, it } from 'vitest'
import { viewBond, type World } from '@luismlorenzana/uma-engine'
import { FLANKS, launch, ordersOf, patrol, PATROL_WAYS, PICKET, refused, rpg, sail, SHIP_PARTS, sortieAt, waysUnder, type Command, type Crewed, type Picket, type RpgCommand, type RpgState, type Ship } from './index'
import { roll } from './rng'

const fill = (s: Ship, want: Command[]) => want.reduce<Command[]>((have, c) => (refused(s, [...have, c]) ? have : [...have, c]), [])
const fire = (s: Ship): Command[] => { const at = SHIP_PARTS.find((p) => s.hp[p] > 0); return at ? [{ do: 'fire', at }, { do: 'fire', at }] : [] }
const fly = (w: Picket, p: (s: Ship) => Command[]) => { let s = launch(w); while (!s.over) s = sail(s, p(s)).ship; return s }
const FIT: Crewed = { helm: 'thruster', guns: 'launcher', shields: 'bulwark', engineering: 'med' }

describe('patrols', () => {
  it('come a new way each time, in turn, and every second one with something of yours out there, six and then again', () => {
    const six = [1, 2, 3, 4, 5, 6].map(patrol)
    expect(six.map((p) => p.way)).toEqual([...PATROL_WAYS])
    expect(six.map((p) => p.ward?.rule ?? null)).toEqual([null, 'guns', null, 'guns', null, 'guns'])
    expect(new Set(six.filter((p) => p.ward).map((p) => p.ward!.cue)).size).toBe(3)
    expect(patrol(7)).toEqual({ ...patrol(1), id: 'patrol-7' })
    expect([sortieAt('patrol-3')?.picket.way, sortieAt('patrol-3')?.below, sortieAt('patrol-0'), sortieAt('patrol-x')]).toEqual(['shrug', undefined, undefined, undefined])
  })
  describe.each([1, 2, 3, 4, 5, 6].map((n) => [patrol(n).id, patrol(n)] as const))('%s', (_, w) => {
    it.each([
      ['does nothing', () => []], ['only closes in', (s: Ship) => fill(s, [{ do: 'close' }])], ['only fires', (s: Ship) => fill(s, fire(s))],
      ['only raises shields', (s: Ship) => fill(s, FLANKS.map((side) => ({ do: 'raise', side })))], ['closes in and fires', (s: Ship) => fill(s, [{ do: 'close' }, ...fire(s)])],
    ] as const)('is never landed under by someone who %s', async (__, p) => { await new Promise((r) => setImmediate(r)); expect(fly(w, p).over).toMatchObject({ landed: false }) })
    // Each yields between flights, so a worker flying six patrols in a row still answers its runner (a minute without one fails CI).
    it('is landed under by random orders no more than the picket is, about one time in twelve at most', async () => {
      let landed = 0
      for (let i = 0; i < 200; i += 1) {
        if (fly(w, (s) => { const all = ordersOf(s); return all[Math.floor(roll('ship', s.round, 'p', 'c', i) * all.length)]! }).over!.landed) landed += 1
        if (i % 20 === 0) await new Promise((r) => setImmediate(r))
      }
      expect(landed / 200).toBeLessThan(0.1)
    })
    it('is landed under by a plan', async () => { await new Promise((r) => setImmediate(r)); expect(waysUnder(w, { most: 1 }).length).toBeGreaterThan(0) }, 60_000)
  })
})

describe('patrols in the save', () => {
  let today = 4
  const world = { random: () => () => 0.37, bond: (her: string) => viewBond(her, { tier: null, bar: 0 }), read: (id: string) => (id === 'life' ? { day: today } : undefined) } as unknown as World
  const who = { helm: 'h1', guns: 'h2', shields: 'h3', engineering: 'h4' } as const
  const apply = (s: RpgState, c: RpgCommand) => rpg.apply(s, c, world).state
  const land = (s: RpgState, picket: string) => {
    const line = waysUnder(sortieAt(picket)!.picket, { most: 1, crew: FIT })[0]!.line
    return apply(line.reduce((x, orders) => apply(x, { type: 'rpg/sail', orders: [...orders] }), apply(s, { type: 'rpg/embark', picket, who, crew: FIT })), { type: 'rpg/land' })
  }
  it('open once the picket’s been flown, go in turn, once a day, and send nobody down', () => {
    const start = rpg.start(world)
    expect(() => apply(start, { type: 'rpg/embark', picket: 'patrol-1', who, crew: FIT })).toThrow('picket first')
    const picketed = land(start, PICKET.id)
    expect([picketed.patrols, picketed.approach?.below]).toEqual([{ flown: 0 }, 'dry-lock'])
    expect(() => apply(picketed, { type: 'rpg/embark', picket: 'patrol-2', who, crew: FIT })).toThrow('next patrol')
    const one = land({ ...picketed, approach: undefined }, 'patrol-1')
    expect([one.patrols, one.approach, one.sortie]).toEqual([{ flown: 1, day: 4 }, undefined, undefined])
    expect(() => apply(one, { type: 'rpg/embark', picket: 'patrol-2', who, crew: FIT })).toThrow('tomorrow')
    today = 5
    expect(land(one, 'patrol-2').patrols).toEqual({ flown: 2, day: 5 })
  }, 60_000)
})
