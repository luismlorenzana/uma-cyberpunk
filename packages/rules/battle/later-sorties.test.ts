// The later acts' sorties (docs/bridge.md, "The later acts' sorties"): each Reach's arrival and the Palinode's over the expedition's
// approach, the Concord's over each inner Queen's board, the Hush's over each of its boards; and none of them won by one order.
import { describe, expect, it } from 'vitest'
import { aboveOf, below, FLANKS, launch, MISSIONS, ordersOf, PICKETS, refused, sail, SHIP_PARTS, SYSTEMS, waysUnder, type Command, type Picket, type Ship } from './index'
import { roll } from './rng'

const fill = (s: Ship, want: Command[]) => want.reduce<Command[]>((have, c) => (refused(s, [...have, c]) ? have : [...have, c]), [])
const fire = (s: Ship): Command[] => { const at = SHIP_PARTS.find((p) => s.hp[p] > 0); return at ? [{ do: 'fire', at }, { do: 'fire', at }] : [] }
const keel: Command[] = [{ do: 'fire', at: 'keel' }, { do: 'fire', at: 'keel' }]
const fly = (w: Picket, p: (s: Ship) => Command[]) => { let s = launch(w); while (!s.over) s = sail(s, p(s)).ship; return s }
const LATER = Object.keys(PICKETS).filter((id) => /^(reach|concord|hush)-|^palinode$/.test(id))

it('flies one over each board the canon gives the later acts', () => {
  expect(LATER).toHaveLength(SYSTEMS.length * 3 + 1)
  for (const system of SYSTEMS) {
    expect([PICKETS[`reach-${system}`]!.below, PICKETS[`concord-${system}`]!.below, PICKETS[`hush-${system}`]!.below]).toEqual(['the-approach', `queen-${system}-inner`, `hush-${system}`])
    expect(PICKETS[`hush-${system}`]!.picket.ward?.rule).toBe('guns')
  }
  expect(PICKETS.palinode).toMatchObject({ below: 'the-approach', picket: { ward: { rule: 'hold' } } })
})

it('takes the five down to each board under what was left of her: her guns on the landing, her hangar\u2019s wave, and nothing she lost', () => {
  const plain = { broken: [], low: false, quick: false, hard: false } as const
  for (const id of LATER) expect(() => below(MISSIONS[PICKETS[id]!.below]!, plain)).not.toThrow()
  const m = MISSIONS['hush-nacre']!, under = below(m, plain), broke = below(m, { ...plain, broken: ['guns', 'tail', 'hangar'] })
  expect(aboveOf(m).hangar).toEqual(m.units.filter((u) => u.arrives).map((u) => u.id))
  expect(under.changes!.length - (m.changes ?? []).length).toBe(3)
  expect([broke.changes!.length - (m.changes ?? []).length, broke.units.some((u) => u.arrives)]).toEqual([0, false])
})

describe.each(LATER.map((id) => [id, PICKETS[id]!.picket] as const))('%s', (_, w) => {
  it.each([
    ['does nothing', () => []], ['only closes in', (s: Ship) => fill(s, [{ do: 'close' }])], ['only fires', (s: Ship) => fill(s, fire(s))],
    ['only raises shields', (s: Ship) => fill(s, FLANKS.map((side) => ({ do: 'raise', side }) as Command))], ['closes in and fires', (s: Ship) => fill(s, [{ do: 'close' }, ...fire(s)])],
    ['only fires at her keel', (s: Ship) => (s.picket.keel ? fill(s, keel) : [])], ['closes in and fires at her keel', (s: Ship) => (s.picket.keel ? fill(s, [{ do: 'close' }, ...keel]) : [])],
    ['closes in, raises the side she shows, and fires at her keel', (s: Ship) => (s.picket.keel ? fill(s, [{ do: 'close' }, keel[0]!, { do: 'raise', side: s.showing }, keel[1]!]) : [])],
  ] as const)('is never landed under by someone who %s', (__, p) => { expect(fly(w, p).over).toMatchObject({ landed: false }) })
  // Each test yields between flights, so a worker that flies sixteen ships in a row still answers its runner.
  it('is all but never landed under by random orders: under one flight in fifty', async () => {
    let landed = 0
    for (let i = 0; i < 200; i += 1) {
      if (fly(w, (s) => { const all = ordersOf(s); return all[Math.floor(roll('ship', s.round, 'p', 'c', i) * all.length)]! }).over!.landed) landed += 1
      if (i % 20 === 0) await new Promise((r) => setImmediate(r))
    }
    expect(landed / 200).toBeLessThan(0.02)
  })
  // The default search keeps 160 lines a round; under the Concord over the cinders it finds two ways at that, and eight at 400.
  it('is landed under three ways', async () => {
    await new Promise((r) => setImmediate(r))
    expect(waysUnder(w, { most: 3, keep: w.id === 'concord-cindervale' ? 400 : 160 }).length).toBeGreaterThanOrEqual(3)
    await new Promise((r) => setImmediate(r))
  }, 300_000)
})
