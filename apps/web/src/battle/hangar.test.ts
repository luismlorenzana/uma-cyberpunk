// The Hangar (docs/rpg/definition.md §8), between missions (docs/operations.md): what it hands out, and what a fight keeps of it.
import { MISSIONS, prepare, unfit } from '@cyber/rules/battle'
import { describe, expect, it } from 'vitest'
import { choices, fit as wear, kitOf, rigsOf, SLOTS, stockOf, type Rigs } from './hangar'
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
  it('has a name and a line for every part and every job', () => {
    for (const key of [...stock.keys(), 'legs/runners']) expect(PART[key.split('/')[1]!], key).toBeDefined()
  })
})

