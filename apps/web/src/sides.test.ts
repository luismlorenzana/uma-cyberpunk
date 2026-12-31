import { describe, expect, it } from 'vitest'
import sides from './sides'

const save = (bonds: Record<string, { tier: string }>, won?: unknown, busy = false) => ({
  state: { life: { bonds }, rpg: { won, fight: busy ? {} : null } },
}) as unknown as Parameters<typeof sides.heart>[0]

describe('the two sides in docs/story.md', () => {
  it('uses the deepest bond and waits for a quiet moment', () => {
    expect(sides.heart(save({}))).toBe(0)
    expect(sides.heart(save({ a: { tier: 'met' }, b: { tier: 'trusted' } }))).toBeCloseTo(3 / 5)
    expect(sides.heart(save({ a: { tier: 'true-love' } }))).toBe(1)
    expect(sides.free(save({}))).toBe(true)
    expect(sides.free(save({}, undefined, true))).toBe(false)
    expect(sides.free({ ...save({}), state: { life: { evening: {} }, rpg: {} } })).toBe(false)
  })

  it('fills the deed side from the systems freed and the acts, not from wins (the canon’s six sides)', () => {
    const deed = (won: Record<string, number>, scenes: string[] = []) => sides.deed({ state: { life: { bonds: {} }, rpg: { won, bag: {} }, story: { played: scenes.map((scene) => ({ scene })), facts: {} } } } as unknown as Parameters<typeof sides.deed>[0])
    // Three wins alone give nothing.
    expect(deed({ 'last-lift': 1, 'the-sweep': 2, 'dry-lock': 1 })).toBe(0)
    // A tenth for each capital freed, by the fight that frees it.
    expect(deed({ 'capital-nacre': 1 })).toBeCloseTo(1 / 10)
    expect(deed({ 'capital-nacre': 1, 'capital-arclight': 3 })).toBeCloseTo(2 / 10)
    // An eighth for each act: a pair boarded, the reveal, a pair's homecoming, the first node freed.
    expect(deed({}, ['pair/1/boarding/scene'])).toBeCloseTo(1 / 8)
    expect(deed({}, ['pair/1/boarding/scene', 'story/reveal/hook'])).toBeCloseTo(2 / 8)
    expect(deed({}, ['pair/1/boarding/scene', 'story/reveal/hook', 'pair/3/homecoming/end'])).toBeCloseTo(3 / 8)
    expect(deed({ 'queen-virelai-outer': 1 })).toBeCloseTo(1 / 8)
    // Everything is the whole side.
    const all = Object.fromEntries(['arclight', 'nacre', 'cindervale', 'far-meridian', 'virelai'].map((s) => [`capital-${s}`, 1]))
    expect(deed({ ...all, 'queen-arclight-outer': 1 }, ['pair/1/boarding/scene', 'story/reveal', 'pair/2/homecoming'])).toBe(1)
  })

  it('counts what an older save has done, read back from storage', () => {
    const older = { state: { life: { bonds: {} }, rpg: { won: { 'capital-cindervale': 1, 'the-sweep': 4 }, bag: {} }, story: { played: [{ scene: 'pair/2/boarding/scene' }], facts: {} } } }
    expect(sides.deed(JSON.parse(JSON.stringify(older)) as Parameters<typeof sides.deed>[0])).toBeCloseTo(1 / 10 + 1 / 8)
    // A save from before the story was kept counts what it won.
    expect(sides.deed({ state: { life: { bonds: {} }, rpg: { won: { 'capital-nacre': 1 } } } } as unknown as Parameters<typeof sides.deed>[0])).toBeCloseTo(1 / 10)
  })
})
