// The camera (RG22, docs/rpg/definition.md §15): one view that doesn't spin, a pinch for two sizes, and a two-finger pull down into a
// flat plan with the heights written on.
import { describe, expect, it } from 'vitest'
import { BOARD_VIEW, nearView, planView, readGesture, type View } from './view'

const home: View = { ...BOARD_VIEW, distance: 20, target: [0, 0, 0] }
describe('the board’s camera', () => {
  it('has two sizes: the whole board, and nearer in, from the same angle', () => {
    const near = nearView(home)
    expect([near.elevation, near.azimuth, near.target]).toEqual([home.elevation, home.azimuth, home.target])
    expect(near.distance).toBeLessThan(home.distance)
  })
  it('tips into a flat plan straight down on the board, without turning', () => {
    const plan = planView(home)
    expect(plan.elevation).toBeGreaterThan(85)
    expect([plan.azimuth, plan.target]).toEqual([home.azimuth, home.target])
  })
  it('reads two fingers at phone size: wider is nearer in, narrower is the whole board, a pull down is the plan and up leaves it', () => {
    const start = { apart: 120, y: 400 }
    expect(readGesture(start, { apart: 180, y: 400 })).toEqual({ near: true })
    expect(readGesture(start, { apart: 70, y: 405 })).toEqual({ near: false })
    expect(readGesture(start, { apart: 125, y: 480 })).toEqual({ flat: true })
    expect(readGesture(start, { apart: 118, y: 320 })).toEqual({ flat: false })
    // Too little to be anything, and a pinch that drifts isn't a pull.
    expect(readGesture(start, { apart: 130, y: 420 })).toBeNull()
    expect(readGesture(start, { apart: 155, y: 470 })).toBeNull()
  })
})
