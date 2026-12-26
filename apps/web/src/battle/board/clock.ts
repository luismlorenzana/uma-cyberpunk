// The board's own time. Everything that moves waits on this clock and never on a timer, so a fight can be sped up,
// skipped, frozen for a hit, or stepped by hand when the page draws no frames.

export type Ease = (t: number) => number
export const linear: Ease = (t) => t
export const smooth: Ease = (t) => t * t * (3 - 2 * t)
export const out: Ease = (t) => 1 - (1 - t) ** 3
export const back: Ease = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2

/** The longest step anything takes at once. */
const STEP = 50
/** The most that's caught up in one go. Longer than this, the phone was put down, and nothing should have happened meanwhile. */
const MOST = 1000
/**
 * Lets the time since the last frame go by, however long that frame took to draw: in short steps, and only the last of them is drawn. A
 * phone that draws slowly shows fewer pictures of a fight, and never a slower fight. Whatever waits on the clock goes on between the steps.
 */
export async function keepUp(ms: number, step: (ms: number, draw: boolean) => void, going: () => boolean = () => true): Promise<void> {
  let left = Math.min(MOST, ms)
  for (; left > STEP; left -= STEP) {
    step(STEP, false)
    // As many turns as it takes a cue inside a cue to begin the next one.
    for (let i = 0; i < 6; i += 1) await Promise.resolve()
    if (!going()) return
  }
  step(left, true)
}

interface Job { left: number; total: number; ease: Ease; each?: (t: number) => void; done: () => void }

export class Clock {
  /** 1 is as drawn; an enemy's turn runs faster, and a skip much faster. */
  speed = 1
  private jobs: Job[] = []
  private frozen = 0

  tick(ms: number) {
    if (this.frozen > 0) { this.frozen -= ms; return }
    const step = ms * this.speed
    for (const job of [...this.jobs]) {
      job.left -= step
      job.each?.(job.ease(Math.min(1, 1 - job.left / job.total)))
      if (job.left <= 0) { this.jobs = this.jobs.filter((j) => j !== job); job.done() }
    }
  }
  /** Stops everything for a beat. A hit that lands is felt here (§15). */
  freeze(ms: number) { if (this.speed <= 2) this.frozen = Math.max(this.frozen, ms) }
  tween(ms: number, each: (t: number) => void, ease: Ease = smooth): Promise<void> {
    if (ms <= 0) { each(1); return Promise.resolve() }
    return new Promise((done) => this.jobs.push({ left: ms, total: ms, ease, each, done }))
  }
  wait(ms: number): Promise<void> { return this.tween(ms, () => {}) }
  get busy() { return this.jobs.length > 0 || this.frozen > 0 }
  /** Drops every job without finishing it: the board is being taken down. */
  clear() { this.jobs = []; this.frozen = 0 }
}
