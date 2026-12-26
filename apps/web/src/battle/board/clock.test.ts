// A fight takes as long as it should, however slowly it's drawn.
import { expect, it } from 'vitest'
import { Clock, keepUp } from './clock'

/** One cue after another, some of them inside others, as the director plays a turn. */
async function turn(clock: Clock) {
  const blow = async () => { await clock.wait(120); await clock.tween(180, () => {}) }
  for (let i = 0; i < 6; i += 1) { await blow(); await Promise.all([clock.wait(100), clock.wait(60)]) }
}
/** How much time goes by until it's over, with a frame every so often. */
async function played(frame: number) {
  const clock = new Clock()
  let over = false, ms = 0, drawn = 0
  void turn(clock).then(() => { over = true })
  for (; !over && ms < 60_000; ms += frame) await keepUp(frame, (part, draw) => { clock.tick(part); if (draw) drawn += 1 })
  return { ms, drawn, frames: ms / frame }
}

it('takes about as long at two frames a second as at sixty', async () => {
  const smooth = await played(1000 / 60)
  expect(smooth.ms).toBeGreaterThan(2300)
  for (const frame of [50, 100, 250, 500]) {
    const slow = await played(frame)
    expect(slow.ms, `a frame every ${frame} ms`).toBeLessThan(smooth.ms * 1.35 + frame)
    // One picture a frame, whatever went by in between.
    expect(slow.drawn).toBe(slow.frames)
  }
})
it('doesn’t play on while the phone’s away, and stops when the board’s taken down', async () => {
  let went = 0
  await keepUp(600_000, (part) => { went += part })
  expect(went).toBe(1000)
  let steps = 0
  await keepUp(1000, () => { steps += 1 }, () => steps < 3)
  expect(steps).toBe(3)
})
