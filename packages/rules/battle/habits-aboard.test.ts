// Her habit at her station (docs/bridge.md, "Her habit at her station"): each kind reads at the station it's about, once a sortie, and a
// timing one wherever she is; and with every station's habit reading, still no one order lands under any sortie, and each is landed three ways.
import { describe, expect, it } from 'vitest'
import { costOf, CROSSING, FLANKS, HABIT_EDGE, launch, patrol, PICKET, raisedOf, readingsOf, refused, rewindsOf, sail, SHIP_PARTS, shotOf, waysUnder, WARSHIPS, type Command, type Picket, type Ship, type StationHabits } from './index'
import { HABITS } from './sheet'

const fill = (s: Ship, want: Command[]) => want.reduce<Command[]>((have, c) => (refused(s, [...have, c]) ? have : [...have, c]), [])
const fire = (s: Ship): Command[] => { const at = SHIP_PARTS.find((p) => s.hp[p] > 0); return at ? [{ do: 'fire', at }, { do: 'fire', at }] : [] }
const keel: Command[] = [{ do: 'fire', at: 'keel' }, { do: 'fire', at: 'keel' }]
/** Every station's habit reading: the most a bridge crew's habits can bring. */
const ALL_FOUR: StationHabits = { helm: 'first-off', guns: 'looks-down', shields: 'one-for-free', engineering: 'fireproof' }
/** And with a timing habit for the ground one: a round more to take back in place of a free mending. */
const TIMED: StationHabits = { ...ALL_FOUR, engineering: 'patient' }

describe('her habit at her station', () => {
  it('reads each kind at the station it’s about, a timing one anywhere, and nothing elsewhere', () => {
    expect(readingsOf(ALL_FOUR)).toEqual({ helm: 'turn', guns: 'shot', shields: 'raise', engineering: 'mend' })
    expect(readingsOf({ helm: 'looks-down', guns: 'first-in' })).toEqual({ guns: 'rewind' })
    for (const kind of Object.keys(HABITS) as (keyof typeof HABITS)[]) for (const h of HABITS[kind]) expect(Object.keys(readingsOf({ helm: h, guns: h, shields: h, engineering: h })).length).toBeGreaterThan(0)
  })
  it('gives a turn and a round’s mending for nothing, a shot 2 harder and a raise 2 higher, each once, and a timing one a round more to take back', () => {
    const plain = launch(PICKET), s = launch(PICKET, undefined, [], undefined, {}, ALL_FOUR)
    expect([costOf({ do: 'turn', to: 'port' }, s), costOf({ do: 'turn', to: 'port' }, plain) > 0]).toEqual([0, true])
    const after = sail(s, [{ do: 'turn', to: 'port' }, { do: 'raise', side: 'port' }, { do: 'fire', at: 'guns' }]).ship
    expect(after.spentPerks).toEqual(expect.arrayContaining(['habit:helm', 'habit:shields', 'habit:guns']))
    expect(costOf({ do: 'turn', to: 'bow' }, after)).toBeGreaterThan(0)
    // Against the same round with no habits: her raise 2 higher and her shot 2 harder, whatever came at the shield after.
    const bare = sail(plain, [{ do: 'turn', to: 'port' }, { do: 'raise', side: 'port' }, { do: 'fire', at: 'guns' }]).ship
    expect([after.shield.port - bare.shield.port, bare.hp.guns - after.hp.guns]).toEqual([HABIT_EDGE, HABIT_EDGE])
    expect(raisedOf(s, s.shield.port)).toBe(raisedOf(plain, plain.shield.port))
    expect(shotOf(s, 0)).toBe(shotOf(plain, 0))
    // A shot at her keel isn't one of her parts.
    const keeled = launch(WARSHIPS[0]!, undefined, [], undefined, {}, ALL_FOUR)
    expect(sail(keeled, [{ do: 'fire', at: 'keel' }]).ship.spentPerks).not.toContain('habit:guns')
    expect(rewindsOf(PICKET, {}, TIMED)).toBe(rewindsOf(PICKET) + 1)
  })
})

describe.each([PICKET, ...WARSHIPS, CROSSING, ...[1, 2, 3, 4, 5, 6].map(patrol)].map((w) => [w.id, w] as const))('%s, with every habit reading', (_, w: Picket) => {
  const one: readonly (readonly [string, (s: Ship) => Command[]])[] = [
    ['does nothing', () => []], ['only closes in', (s) => fill(s, [{ do: 'close' }])], ['only fires', (s) => fill(s, fire(s))],
    ['only raises shields', (s) => fill(s, FLANKS.map((side) => ({ do: 'raise', side }) as Command))], ['closes in and fires', (s) => fill(s, [{ do: 'close' }, ...fire(s)])],
    ...(w.keel ? [['only fires at her keel', (s: Ship) => fill(s, keel)], ['closes in and fires at her keel', (s: Ship) => fill(s, [{ do: 'close' }, ...keel])]] as const : []),
  ]
  // Each yields first, so a worker flying thirteen ships in a row still answers its runner (a minute without one fails CI).
  it.each(one)('is never landed under by someone who %s', async (__, p) => {
    await new Promise((r) => setImmediate(r))
    for (const habits of [ALL_FOUR, TIMED]) { let s = launch(w, undefined, [], undefined, {}, habits); while (!s.over) s = sail(s, p(s)).ship; expect(s.over).toMatchObject({ landed: false }) }
  })
  it('is landed under three ways', async () => {
    await new Promise((r) => setImmediate(r))
    expect(waysUnder(w, { habits: ALL_FOUR, most: 3 }).length).toBeGreaterThanOrEqual(3)
    await new Promise((r) => setImmediate(r))
  }, 120_000)
})
