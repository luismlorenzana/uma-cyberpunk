// The Hangar (docs/rpg/definition.md §8), between missions (docs/operations.md): what it hands out, and what a fight keeps of it.
import { CORES, MISSIONS, PLAIN_STATS, prepare, unfit, type CoreId, type Rig, type Sheet } from '@cyber/rules/battle'
import { describe, expect, it } from 'vitest'
import { choices, fit as wear, kitOf, rigsFrom, rigsOf, SLOTS, stockOf, type Rigs } from './hangar'
import { PART } from './words'

describe('the Hangar', () => {
  const m = MISSIONS['dry-lock']!, came = rigsOf(m), stock = stockOf(m, [])
  const count = (rigs: Rigs, key: string) => Object.values(rigs).flatMap((r) => [`core/${r.core}`, `legs/${r.legs}`, `back/${r.back}`, `arm/${r.left}`, `arm/${r.right}`]).filter((k) => k === key).length
  it('never hands out more of a part than there is: it swaps, and nobody’s left short', () => {
    // The only launcher is on Night Ferry. Paper Static takes it, and Night Ferry gets her Deck.
    const next = wear(stock, came, 'net', 'back', 'launcher') as Rigs
    expect([next['net']!.back, next['her']!.back]).toEqual(['launcher', 'deck'])
    for (const [key, n] of stock) expect(count(next, key), key).toBeLessThanOrEqual(n)
    expect(wear(stock, came, 'her', 'left', 'maul')).toBe('That’s more than she can carry.')
    expect(wear(stock, came, 'blade', 'right', 'shield')).toBe('She’d have nothing to strike with.')
  })
  it('stays honest however it’s used', () => {
    let rigs = came, n = 0
    for (let i = 0; i < 400; i += 1) {
      const id = Object.keys(came)[(i * 7) % 5]!, slot = SLOTS[(i * 3) % 5]!, all = choices(stock, rigs, id, slot), pick = all[(i * 11) % all.length]!, next = wear(stock, rigs, id, slot, pick.part)
      expect(typeof next === 'string').toBe(pick.no !== null)
      if (typeof next !== 'string') { rigs = next; n += 1 }
      for (const [key, most] of stock) expect(count(rigs, key), key).toBeLessThanOrEqual(most)
      for (const r of Object.values(rigs)) expect(unfit(r)).toBeNull()
    }
    expect(n).toBeGreaterThan(100)
    expect(prepare('dry-lock', 1, kitOf(m, rigs)).state.units).toHaveLength(m.units.length)
  })
  it('has what was kept from the fights before, and keeps only what changed', () => {
    expect(choices(stock, came, 'her', 'legs').some((c) => c.part === 'runners')).toBe(false)
    expect(choices(stockOf(m, ['legs/runners', 'arm/cannon']), came, 'her', 'legs').find((c) => c.part === 'runners')).toMatchObject({ free: 1, no: null })
    expect(kitOf(m, came)).toEqual({})
    expect(Object.keys(kitOf(m, wear(stock, came, 'her', 'core', 'light') as Rigs))).toEqual(['her'])
  })
  it('puts one more of every kind of spare on the shelf at each of the crew level’s five shelf steps (definition section 10)', () => {
    const at = (shelf: number) => stockOf(m, [], shelf)
    for (const step of [1, 2, 3, 4, 5]) for (const [id, n] of at(0)) {
      const spare = ['arm/rifle', 'arm/machine-gun', 'arm/blade', 'arm/shield', 'core/light', 'core/plated', 'core/reactor', 'legs/anchors', 'legs/hovers', 'legs/walkers', 'back/deck'].includes(id)
      expect(at(step).get(id), `${id} at step ${step}`).toBe(n + (spare ? step : 0))
    }
  })
  it('refuses exactly what the fight refuses, weighed against her own carry: Power 1 and 5, at level 1 and 20 (§8)', () => {
    const seat = Object.keys(came)[0]!, big = new Map([...stock].map(([k]) => [k, 9] as [string, number]))
    const sheet = (power: number): Sheet => ({ id: 'x', role: 'med', stats: { ...PLAIN_STATS, power }, habit: 'patient', signature: { shape: 'ring', twist: 'burn' }, party: 'p' })
    let refused = 0, taken = 0
    for (const level of [1, 20]) for (const power of [1, 5]) {
      const grown = { level, sheet: sheet(power) }, growns = { [seat]: grown }
      for (const core of Object.keys(CORES) as CoreId[]) for (const legs of ['walkers', 'hovers', 'anchors'] as const) for (const right of ['blade', 'rifle', 'shield', 'machine-gun'] as const) {
        // Her right arm goes on last, so the Hangar weighs the whole rig as it takes it.
        const bare: Rig = { ...came[seat]!, core, legs, right: null }, hangar = wear(big, { ...came, [seat]: bare }, seat, 'right', right, growns)
        const fights = (() => { try { prepare('dry-lock', 1, { [seat]: { ...bare, right } }, undefined, { [seat]: grown }); return true } catch { return false } })()
        expect(typeof hangar !== 'string', `${level} ${power} ${core} ${legs} ${right}`).toBe(fights)
        if (fights) taken += 1; else refused += 1
      }
    }
    // Both kinds come up, so the agreement means something.
    expect([refused > 0, taken > 0]).toEqual([true, true])
  })
  it('starts each of them in the rig she last went out in, as far as the shelf has it', () => {
    const seat = Object.keys(came)[1]!, mine: Rig = { ...came[seat]!, core: 'light' }
    expect(rigsFrom(m, stock, { [seat]: mine })[seat]).toEqual(mine)
    // Nothing that isn't on the shelf: what she wore that isn't here, she comes in as she came.
    expect(rigsFrom(m, stock, { [seat]: { ...mine, legs: 'runners' } })[seat]!.legs).toBe(came[seat]!.legs)
  })
  it('has a name and a line for every part and every job', () => {
    for (const key of [...stock.keys(), 'legs/runners']) expect(PART[key.split('/')[1]!], key).toBeDefined()
  })
})

