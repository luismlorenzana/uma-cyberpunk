// uma-life 5.3.0's one road to Trusted (canon `pages/bonds.md`, the tiers), as Uma Cyberpunk plays it: only her trust scene
// makes her Trusted, and that scene waits until she's aboard (`pages/bonds.md`, "Uma Cyberpunk · before the ship arrives").
import { expect, it } from 'vitest'
import type { World } from '@luismlorenzana/uma-engine'
import { life, nextWith, STEPS, STRANGER, type LifeState } from '@luismlorenzana/uma-life'

const world = { game: 'cyberpunk', random: () => () => .5, read: () => undefined } as unknown as World
const her = 'one'
const friend = (aboard: boolean, steps = STEPS.indexOf('trusted')): LifeState => ({
  ...life.start(world),
  cast: { [her]: {} },
  bonds: { [her]: { ...STRANGER, tier: 'friend', steps, together: 99, evenings: 99, ...(aboard && { aboard: true as const }) } },
})
const done = (state: LifeState, name: string) => life.hear!(state, {
  type: 'story/done', scene: `heroine/${her}/${name}`, heroine: her, source: 'stand-in', earned: ['tier/trusted'], again: false,
}, world)

it('keeps her trust scene waiting until she is aboard', () => {
  expect(nextWith(friend(false), 'cyberpunk', her)).toMatchObject({ step: 'trusted', ready: false, waits: 'aboard' })
  expect(nextWith(friend(true), 'cyberpunk', her)).toMatchObject({ step: 'trusted', ready: true })
})

it('gives Trusted from her trust scene, and from no friendship scene', () => {
  for (const name of ['friend-1', 'friend-2', 'friend-3'] as const) {
    const before = friend(true, STEPS.indexOf(name))
    expect(done(before, name).bonds[her]?.tier).toBe('friend')
  }
  expect(done(friend(true), 'trusted').bonds[her]?.tier).toBe('trusted')
})
