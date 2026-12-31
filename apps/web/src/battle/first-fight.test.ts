// The first fight shows only what it teaches, and plays its end as a tap would hurry it (docs/rpg/definition.md §5, #381).
import { prepare } from '@cyber/rules/battle'
import { describe, expect, it } from 'vitest'
import { LAST_LIFT } from './staging/last-lift'
import { stagingOf } from './staging'

describe('the first fight', () => {
  it('is the one staging marked first, so only it leaves out what later fights teach', () => {
    expect([LAST_LIFT.first, stagingOf('dry-lock').first]).toEqual([true, undefined])
  })
  it('keeps its objective and its count, and says nothing more of the count once it’s won', () => {
    const s = prepare('last-lift', 1, {}, undefined, undefined, { opening: 'short' }).state
    expect(LAST_LIFT.goal(s, false)).toMatchObject({ want: 'Break the cannon arm', now: expect.stringMatching(/turns left|Last turn/) })
    expect(LAST_LIFT.goal({ ...s, over: { won: true } } as typeof s, false).now).toBe('')
    expect(LAST_LIFT.goal(s, true).now).toBe('It’s stopped')
  })
})
