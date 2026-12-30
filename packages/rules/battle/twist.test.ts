// Story boards with twists (docs/rpg/definition.md §6, "Twists"): every party meets a shared board its own way, by the system it's
// fought in and by which party of its sister pair it is, and the boards keep their bands.
import { describe, expect, it } from 'vitest'
import { careful, heightAt, keyOf, MISSIONS, patchOf, prepare, replay, step, SYSTEMS, TWIST_GROUND, TWIST_SOONER, twistable, twistOn, WAVE_SOONER, waveOf, type BoardTwist, type Crew, type Fight, type Mission, type Terms } from './index'

/** The first act's boards, which all forty parties fight, and the third act's, which the twenty pairs share. */
const ACT_ONE = ['the-sweep', 'dry-lock', 'the-roofs', 'the-cage-car', 'the-relay', 'the-challenge', 'the-last-way']
const ACT_THREE = ['the-sweep-3', 'the-gate', 'the-far-side', 'the-relay-3', 'the-approach', 'the-conductor']
/** A wave: a sister pair from every system (the canon's `games/cyberpunk/index.md`). */
const WAVE: readonly BoardTwist[] = SYSTEMS.flatMap((system) => [{ system }, { system, second: true as const }])
const LATER: Crew = Object.fromEntries(['her', 'blade', 'gun', 'net', 'med'].map((id) => [id, { level: 12, ranks: { bulwark: 3, thruster: 3, launcher: 3, deck: 3, med: 3 } }]))

describe.each([...ACT_ONE, ...ACT_THREE])('%s, twisted', (id) => {
  const m: Mission = MISSIONS[id]!
  it('is met a different way by each of a wave’s ten parties', () => {
    const ways = WAVE.map((t) => JSON.stringify([twistOn(m, t).units.map((u) => [u.id, u.at, u.first]), twistOn(m, t).floor]))
    expect(new Set(ways).size).toBe(WAVE.length)
  })
  it('lays its system’s ground where nobody starts or stands beside, nothing’s used, and fire well away from oil', () => {
    for (const system of SYSTEMS) {
      const ground = TWIST_GROUND[system], patch = ground ? patchOf(m, ground) : []
      expect(patch.length, system).toBe(ground ? 3 : 0)
      const taken = new Set([...m.units.map((u) => u.at), ...m.cover.map((c) => c.at), ...m.blocked, ...(m.prizes ?? []).map((p) => p.at)].map(([x, z]) => keyOf(x, z)))
      for (const t of patch) {
        expect(taken.has(keyOf(...t)), `${system} ${t}`).toBe(false)
        expect(heightAt(m, t)).toBe(0)
        expect(m.units.some((u) => !u.arrives && Math.abs(u.at[0] - t[0]) <= 1 && Math.abs(u.at[1] - t[1]) <= 1), `${system} ${t}`).toBe(false)
        if (ground === 'fire') expect(m.cover.some((c) => c.holds === 'oil' && Math.abs(c.at[0] - t[0]) <= 2 && Math.abs(c.at[1] - t[1]) <= 2)).toBe(false)
      }
    }
  })
  it('brings the second party’s arrivals in from the other side, as high, never two on a tile, or else sooner', () => {
    const twisted = twistOn(m, { system: 'arclight', second: true }), came = m.units.filter((u) => u.arrives), now = came.map((u) => twisted.units.find((x) => x.id === u.id)!)
    expect(new Set(twisted.units.map((u) => keyOf(...u.at))).size).toBe(twisted.units.length)
    for (const [i, u] of now.entries()) expect(heightAt(m, u.at)).toBe(heightAt(m, came[i]!.at))
    const moved = now.some((u, i) => keyOf(...u.at) !== keyOf(...came[i]!.at))
    if (!moved) expect(now.map((u) => u.first)).toEqual(came.map((u) => Math.max(0, u.first - TWIST_SOONER)))
  })
  it('plays back the same: the twist is in its terms', () => {
    const terms: Terms = { twist: { system: 'cindervale', second: true } }, crew = ACT_THREE.includes(id) ? LATER : undefined
    let f: Fight = prepare(id, 3, {}, undefined, crew, terms)
    for (let i = 0; i < 6 && !f.state.over; i += 1) f = step(f, careful(1, 3)(f.state))
    expect(replay(id, 3, f.turns, {}, undefined, crew, terms).state).toEqual(f.state)
  })
})

describe('each wave (docs/rpg/definition.md §6, "Each wave")', () => {
  const m: Mission = MISSIONS['the-sweep']!, firsts = (x: Mission) => x.units.filter((u) => u.arrives).map((u) => u.first)
  const lying = (x: Mission, g: string) => (x.floor?.lies?.[g as 'water'] ?? []).length
  it('is ten parties, by their number', () => { expect([1, 10, 11, 20, 21, 31, 40].map(waveOf)).toEqual([1, 1, 2, 2, 3, 4, 4]) })
  it('brings the second wave’s arrivals a round sooner, never before the fight starts', () => {
    expect(firsts(twistOn(m, { system: 'nacre', wave: 2 }))).toEqual(firsts(m).map((f) => Math.max(0, f - WAVE_SOONER)))
    expect(firsts(twistOn(m, { system: 'nacre', wave: 1 }))).toEqual(firsts(m))
  })
  it('lays the third wave’s trouble twice over, and gives a system with none the second wave’s instead', () => {
    const one = twistOn(m, { system: 'nacre' }), three = twistOn(m, { system: 'nacre', wave: 3 })
    expect(lying(three, 'water')).toBeGreaterThan(lying(one, 'water'))
    expect(firsts(three)).toEqual(firsts(m))
    expect(firsts(twistOn(m, { system: 'arclight', wave: 3 }))).toEqual(firsts(twistOn(m, { system: 'arclight', wave: 2 })))
  })
  it('gives the fourth wave both', () => {
    const four = twistOn(m, { system: 'nacre', wave: 4 })
    expect([lying(four, 'water'), firsts(four)]).toEqual([lying(twistOn(m, { system: 'nacre', wave: 3 }), 'water'), firsts(twistOn(m, { system: 'nacre', wave: 2 }))])
  })
})

describe('which boards are twisted', () => {
  it('is a party’s or a pair’s chapter: the ones more than one party fights', () => {
    expect(['party/3/strike/road', 'pair/7/crossing/objective', 'home/nacre/capital/road', 'story/finale-1/objective', 'dry-lock'].map(twistable)).toEqual([true, true, false, false, false])
  })
})

describe('the bands hold (docs/rpg/definition.md §6)', () => {
  // The same careful player as every board's own test, right 85 times in 100, meeting the board as a whole wave does: all ten of its
  // twists, two fights each. Each twist on its own, over forty fights, is in the page.
  it.each(ACT_ONE)('%s, as a wave meets it, is still won by a careful player between a half and nine in ten', async (id) => {
    let won = 0, fought = 0
    for (const [k, t] of WAVE.entries()) for (const seed of [k, k + 10]) {
      let f = prepare(id, seed, {}, undefined, undefined, { twist: t })
      while (!f.state.over && f.turns.length < 80) f = step(f, careful(0.85, seed)(f.state))
      fought += 1
      if (f.state.over?.won) won += 1
      await new Promise((r) => setImmediate(r))
    }
    expect(won / fought).toBeGreaterThan(0.45)
    expect(won / fought).toBeLessThan(0.97)
  }, 120_000)  // And as the third and fourth waves meet it, the strongest additions: the whole wave's ten twists, four fights each, the forty a board
  // and wave docs/rpg/definition.md §6 ("Each wave") gives.
  it.each(ACT_ONE)('%s, as the third and fourth waves meet it, is still won between a half and nine in ten', async (id) => {
    let won = 0, fought = 0
    for (const wave of [3, 4] as const) for (const [k, t] of WAVE.entries()) for (const seed of [k, k + 10, k + 20, k + 30]) {
      let f = prepare(id, seed, {}, undefined, undefined, { twist: { ...t, wave } })
      while (!f.state.over && f.turns.length < 80) f = step(f, careful(0.85, seed)(f.state))
      fought += 1
      if (f.state.over?.won) won += 1
      await new Promise((r) => setImmediate(r))
    }
    expect(won / fought).toBeGreaterThan(0.45)
    expect(won / fought).toBeLessThan(0.97)
  }, 120_000)
})
