// The boards as built, as their pages count them (docs/foes.md, "Where they're fought", and docs/rpg/definition.md §6): 65 boards on 35
// maps, and each board's line on its page what the board is.
import { describe, expect, it } from 'vitest'
import { MISSIONS } from './index'

describe('the boards', () => {
  it('are 65 on 35 maps, and the 22 maps that carry one board each are the ones the page names', () => {
    const all = Object.values(MISSIONS), maps = new Map<string, string[]>()
    for (const m of all) maps.set(m.heights.join('/'), [...(maps.get(m.heights.join('/')) ?? []), m.id])
    expect([all.length, maps.size]).toEqual([65, 35])
    expect([...maps.values()].filter((v) => v.length === 1).map((v) => v[0]).sort()).toEqual([
      'last-lift', 'dry-lock', 'the-challenge', 'the-last-way', 'the-roofs', 'the-far-side',
      ...['nacre', 'cindervale', 'far-meridian', 'virelai'].flatMap((s) => [`lieutenant-${s}-outer`, `lieutenant-${s}-inner`]),
      ...['arclight', 'nacre', 'cindervale', 'far-meridian', 'virelai'].map((s) => `capital-${s}`),
      'contract-scrapyard', 'contract-hold', 'contract-tanks',
    ].sort())
  })
  it('make both peoples twice as hard to put down lighter on their Herald’s board, with nobody up with a rifle', () => {
    for (const id of ['herald-nacre-inner-1', 'herald-cindervale-inner-1']) {
      const m = MISSIONS[id]!, chorus = m.units.filter((u) => u.side === 'foe' && !u.tier && !u.fixed)
      expect(chorus.length, id).toBeGreaterThan(0)
      for (const u of chorus) expect([u.arms.left, u.arms.right], `${id} ${u.id}`).not.toContain('rifle')
      expect(m.units.some((u) => u.id === 'high'), id).toBe(false)
    }
    // Everybody else's keeps her rifle up high.
    expect(MISSIONS['herald-cindervale-outer-1']!.units.some((u) => u.id === 'high')).toBe(true)
  })
})
