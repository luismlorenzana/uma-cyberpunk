// Taps, without a screen: whatever's tapped, in whatever order, the turn it makes is one the rules take, and everything she's learned can
// be reached with a finger.
import { at, begin, foeTurn, HABITS, isCrewTurn, MISSIONS, PLAIN_STATS, play, prepare, same, step, SHAPES, signs, take, TWISTS, unitOf, type Crew, type Mission, type Rank, type State, type Tile, type UnitSetup } from '@cyber/rules/battle'
import { describe, expect, it } from 'vitest'
import { aimedOf, allowed, extrasFor, goesOnTo, handy, litFor, pickUp, placed, reachOf, tap, turnOf, walking, wouldLie, type Picking, type Plan } from './plan'

const EVERY = Object.values(HABITS).flat()
const roll = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
/** Five who've learned everything, know each other well, and have a signature of each shape in turn. */
const learned = (n: number): Crew => Object.fromEntries(['her', 'blade', 'gun', 'net', 'med'].map((seat, i, all) => [seat, {
  level: 12, ranks: { bulwark: 5, thruster: 5, launcher: 5, deck: 5, med: 5 } as Record<'bulwark' | 'thruster' | 'launcher' | 'deck' | 'med', Rank>, perks: { friend: true, trusted: true, dating: true, trueLove: true },
  partners: { [all[(i + 1) % 5]!]: 3 as const }, sheet: { id: seat, role: 'med' as const, stats: PLAIN_STATS, habit: EVERY[(n + i) % EVERY.length]!, signature: { shape: SHAPES[(n + i) % 10]!, twist: TWISTS[(n * 3 + i) % 10]! }, party: 'x' },
}]))
const fullyCharged = (s: State): State => ({ ...s, units: s.units.map((u) => (u.id === s.acting ? { ...u, charge: 3 } : u)) })

describe('any tap at all', () => {
  it('makes a turn the rules will take, on every mission, with everything learned', async () => {
    const kinds = new Set<string>()
    // A shorter first mission draws fewer taps. Give every board its own repeatable stream: forty-eight draws on the first six, which
    // reach every kind of tap there is, and sixteen on each board since. It lets the worker read the runner's replies between draws,
    // or a slow machine times out the test run (#294).
    for (const [index, id] of Object.keys(MISSIONS).entries()) for (let n = 0; n < (index < 6 ? 48 : 16); n += 1) {
      await new Promise((r) => setImmediate(r))
      const pick = roll(77 + n + index * 1000)
      let s = prepare(id, n + 1, {}, undefined, learned(n)).state
      for (let turn = 0; turn < 16 && !s.over; turn += 1) {
        while (s.acting && !isCrewTurn(s) && !s.over) s = play(s, foeTurn(s)).state
        if (s.over || !s.acting) break
        if (turn % 2) s = fullyCharged(s)
        const r = reachOf(s), wide = s.mission.heights[0]!.length, deep = s.mission.heights.length
        let plan: Plan | null = null, picking: Picking = null
        for (let i = 0; i < 14; i += 1) {
          const what = pick()
          if (what < 0.65) {
            const tile: Tile = [Math.floor(pick() * wide), Math.floor(pick() * deep)], on = s.units.find((u) => u.here && !u.kneels && same(at(u), tile))
            const said = tap(r, plan, picking, { tile, ...(on && pick() < 0.8 && { unit: on.id }) })
            plan = said.plan; if (said.picking !== undefined) picking = said.picking
          } else if (what < 0.82) { const all = ['sign', 'watch', 'lock', 'jam', 'bash', 'take-over', 'blackout', 'mend', 'raise', 'shell', 'wall', 'then'] as const, kind = all[Math.floor(pick() * all.length)]!; if (kind !== 'then' || goesOnTo(s, plan).length) { const said = pickUp(r, plan, picking, kind); plan = said.plan; picking = said.picking ?? null } }
          else if (plan) { const extras = extrasFor(s, r.id, plan), next = extras[Math.floor(pick() * extras.length)]; if (next) { kinds.add(next.kind); plan = next.plan } }
          if (plan) { const t = turnOf(s, plan); expect(allowed(s, t), `${id} ${JSON.stringify(t)}`).toBe(true); for (const k of ['strike', 'job', 'sign', 'open', 'smash', 'then', 'drop', 'face'] as const) if (t[k]) kinds.add(k); if (t.job) kinds.add(t.job.kind); if (t.sign) kinds.add(t.sign.kind) }
          for (const m of litFor(r, plan, picking, null)) expect(m.tile[0] >= 0 && m.tile[1] >= 0 && m.tile[0] < wide && m.tile[1] < deep, `${id} lights ${m.tile}`).toBe(true)
        }
        s = play(s, plan ? turnOf(s, plan) : { unit: r.id, to: [unitOf(s, r.id).x, unitOf(s, r.id).z] }).state
      }
    }
    // Nothing she can learn is out of a finger's reach.
    expect([...kinds]).toEqual(expect.arrayContaining(['strike', 'job', 'sign', 'smash', 'face', 'charged', 'called', 'pair', 'drop', 'shell', 'wall', 'watch', 'jam', 'lock', 'mend', 'blackout', 'leap', 'swap', 'push', 'cone', 'ring', 'field', 'mark']))
  }, 120_000)
})

const HP = { core: 30, left: 12, right: 12, legs: 14 }
const rig = (id: string, side: 'crew' | 'foe', spot: Tile, more: Partial<UnitSetup> = {}): UnitSetup => ({ id, side, at: spot, face: side === 'crew' ? 'N' : 'S', hp: HP, arms: { left: null, right: 'rifle' }, charge: 3, move: 4, climb: 1, every: 100, first: side === 'crew' ? 0 : 50, reactions: [], ...more })
const board = (units: UnitSetup[], more: Partial<Mission> = {}): State => begin({ id: 'test', heights: Array.from({ length: 7 }, () => '0000000'), blocked: [], cover: [], units, counts: [], goal: { kind: 'cancel', count: 'none' }, rewinds: 1, ...more }, 1).state
const played = (s: State, plan: Plan | null) => { const t = turnOf(s, plan!); return { turn: t, cues: take(s, t).cues } }

describe('two or three taps', () => {
  it('previews the exposed side of the objective, then respects a different tile', () => {
    const fight = prepare('last-lift', 1), s = fight.state
    const r = reachOf(s), first = tap(r, null, null, { unit: 'soldier' }).plan!
    const flank = tap(r, first, null, { tile: [1, 3] }).plan!
    const next = reachOf(step(fight, turnOf(s, flank)).state)
    const aim = tap(next, null, null, { unit: 'machine' }).plan!
    expect([aim.to, aim.part]).toEqual([[3, 1], 'right'])
    expect(tap(next, aim, null, { tile: [4, 2] }).plan!.to).toEqual([4, 2])
  })
  it('one on a foe walks her to somewhere she can strike from; one on a tile changes the side', () => {
    const s = prepare('last-lift', 1).state, r = reachOf(s), one = tap(r, null, null, { unit: 'soldier', tile: [3, 4] }).plan!
    expect([aimedOf(one), one.part]).toEqual(['soldier', 'right'])
    expect(tap(r, one, null, { tile: [2, 3] }).plan!.to).toEqual([2, 3])
  })
  it('too far is said, and nothing’s planned', () => { expect(tap(reachOf(board([rig('a', 'crew', [0, 6], { move: 1, arms: { left: null, right: 'blade' } }), rig('x', 'foe', [6, 0])])), null, null, { unit: 'x', tile: [6, 0] })).toEqual({ plan: null, says: 'far' }) })
  it('the same tile again turns her where she stands', () => {
    const s = board([rig('a', 'crew', [3, 6]), rig('x', 'foe', [3, 0])]), r = reachOf(s), first = tap(r, null, null, { tile: [2, 5] }).plan!, turned = tap(r, first, null, { tile: [2, 5] }).plan!, again = tap(r, turned, null, { tile: [2, 5] }).plan!
    expect([first.face, turned.face, again.face]).toEqual([undefined, 'E', 'S'])
    expect(played(s, again).cues).toContainEqual({ kind: 'face', unit: 'a', face: 'S' })
  })
  it('a barrel is something to strike', () => {
    const s = board([rig('a', 'crew', [3, 6]), rig('x', 'foe', [3, 2])], { cover: [{ id: 'barrel', at: [3, 3], hp: 4, holds: 'oil' }] }), plan = tap(reachOf(s), null, null, { tile: [3, 3] }).plan!
    expect(plan.smash?.prop).toBe('barrel')
    expect(wouldLie(s, turnOf(s, plan)).tiles.map((t) => t.kind)).toContain('oil')
  })
})

describe('what else goes into it', () => {
  const s = board([rig('a', 'crew', [3, 6], { charged: true, arms: { left: 'blade', right: 'rifle' }, skills: ['call-it', 'after-break', 'drop-in'], partners: { b: 3 }, perks: { trusted: true } }), rig('b', 'crew', [1, 3], { first: 20 }), rig('x', 'foe', [3, 2], { hp: { ...HP, right: 4 } })]), r = reachOf(s)
  const plan = tap(r, null, null, { unit: 'x', tile: [3, 2] }).plan!, extras = extrasFor(s, 'a', plan), of = (kind: string) => extras.find((e) => e.kind === kind)
  it('offers the charged move, any part, a landing behind and the pair’s own move, and each is a turn', () => {
    expect(extras.map((e) => e.kind).sort()).toEqual(['called', 'charged', 'drop', 'pair'])
    expect(played(s, of('pair')!.plan).turn.strike).toMatchObject({ pair: 'b' })
    expect(played(s, of('called')!.plan).turn.strike).toMatchObject({ called: true })
    expect(played(s, of('drop')!.plan).turn).toMatchObject({ drop: 'x', to: [3, 1] })
  })
  it('takes each off again', () => { for (const kind of ['charged', 'called', 'pair', 'drop']) { const on = of(kind)!.plan, off = extrasFor(s, 'a', on).find((e) => e.kind === kind)!; expect([kind, off.on]).toEqual([kind, true]); const t = turnOf(s, off.plan); expect([t.drop, t.strike!.charged, t.strike!.called, t.strike!.pair]).toEqual([undefined, undefined, undefined, undefined]) } })
  it('offers her other arm when either would reach', () => {
    const two = board([rig('a', 'crew', [3, 4], { arms: { left: 'blade', right: 'machine-gun' } }), rig('x', 'foe', [3, 3])]), first = tap(reachOf(two), null, null, { unit: 'x', tile: [3, 3] }).plan!, other = extrasFor(two, 'a', first).find((e) => e.kind === 'arm')!
    expect(new Set([first.option!.arm, other.plan.option!.arm])).toEqual(new Set(['left', 'right']))
  })
  it('goes on two tiles after a break, when she’s learned to', () => {
    const hit: Plan = { ...plan, part: 'right' }, on = goesOnTo(s, hit)
    expect(on.length).toBeGreaterThan(2)
    const up = pickUp(r, hit, null, 'then'), gone = tap(r, up.plan, up.picking!, { tile: on[1]! })
    expect(played(s, gone.plan).turn.then).toEqual(on[1])
    expect(tap(r, up.plan, up.picking!, { tile: [6, 6] }).says).toBe('after')
  })
})

describe('her job, her signature and the Captain', () => {
  it('watches the way that’s tapped, and turns one arm off', () => {
    const s = board([rig('a', 'crew', [3, 6], { skills: ['watch', 'jam', 'lock'] }), rig('x', 'foe', [3, 3], { arms: { left: 'shield', right: 'machine-gun' } })]), r = reachOf(s)
    const w = pickUp(r, null, null, 'watch'), looked = tap(r, w.plan, w.picking!, { tile: [0, 6] })
    expect(played(s, looked.plan).turn.job).toEqual({ kind: 'watch', face: 'W' })
    const l = pickUp(r, null, null, 'lock')
    // The arm that would hurt, unless she's told otherwise.
    expect(played(s, tap(r, l.plan, l.picking!, { unit: 'x', tile: [3, 3] }).plan).turn.job).toEqual({ kind: 'lock', unit: 'x', arm: 'right' })
  })
  it('bashes whoever’s beside her with a shield arm', () => {
    const s = board([rig('a', 'crew', [3, 4], { arms: { left: 'shield', right: 'machine-gun' }, skills: ['bash'] }), rig('x', 'foe', [3, 3])]), r = reachOf(s), up = pickUp(r, null, null, 'bash')
    expect(played(s, tap(r, up.plan, up.picking!, { unit: 'x', tile: [3, 3] }).plan).cues.some((c) => c.kind === 'push')).toBe(true)
  })
  it('has nothing to point for a blackout or a ring', () => {
    const s = board([rig('a', 'crew', [3, 4], { skills: ['blackout'], signature: { shape: 'ring', twist: 'later' } }), rig('x', 'foe', [3, 3])]), r = reachOf(s)
    expect(pickUp(r, null, null, 'blackout').plan!.job).toEqual({ kind: 'blackout' })
    expect(pickUp(r, null, null, 'sign').plan!.sign).toEqual({ kind: 'ring' })
  })
  it('throws somebody in two taps: who, and where', () => {
    const s = board([rig('a', 'crew', [3, 4], { signature: { shape: 'throw', twist: 'later' } }), rig('x', 'foe', [3, 3])]), r = reachOf(s), up = pickUp(r, null, null, 'sign')
    const who = tap(r, up.plan, 'sign', { unit: 'x', tile: [3, 3] }).plan!, there = signs(s, 'a').flatMap((a) => (a.kind === 'throw' ? [a.at] : [])).at(-1)!
    expect(tap(r, who, 'sign', { tile: there }).plan!.sign).toEqual({ kind: 'throw', unit: 'x', at: there })
  })
  it('puts a wall across, and turns it with the same tap', () => {
    const s = board([rig('a', 'crew', [3, 6]), rig('x', 'foe', [3, 0])], { orders: 2, calls: ['drop-a-wall', 'strike-from-orbit', 'pull-her-out'] }), one = placed(s, 'drop-a-wall', { tile: [3, 3] })!, two = placed(s, 'drop-a-wall', { tile: [3, 3] }, one)!
    expect([one, two]).toEqual([{ kind: 'drop-a-wall', tiles: [[2, 3], [3, 3], [4, 3]] }, { kind: 'drop-a-wall', tiles: [[3, 2], [3, 3], [3, 4]] }])
    expect(placed(s, 'strike-from-orbit', { tile: [3, 1] })).toEqual({ kind: 'strike-from-orbit', at: [3, 1] })
    expect(placed(s, 'pull-her-out', { unit: 'a' })).toBeNull()
  })
  it('finds the switches she could throw from where she’d be', () => {
    const s = prepare('dry-lock', 1).state, r = reachOf(s), beside = r.switches.find((k) => k.what === 'crane')!
    expect(handy(r, walking(beside.to)).map((k) => k.id)).toEqual(['crane'])
    expect(handy(r, null)).toEqual([])
  })
})
