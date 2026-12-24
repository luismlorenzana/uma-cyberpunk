// Walking a scene's steps. It has its own file so the first load leaves out the story check's rules.
import type { Step } from './types'

/** Every step, nested choices and branches included, with its path. */
export function* walkSteps(steps: readonly Step[], path: string): Generator<{ step: Step; path: string }> {
  for (const [i, step] of steps.entries()) {
    const p = `${path}[${i}]`
    yield { step, path: p }
    if (step.kind === 'choice') for (const [j, o] of step.options.entries()) yield* walkSteps(o.then, `${p}.choice[${j}].then`)
    if (step.kind === 'captain') for (const [j, o] of step.options.entries()) yield* walkSteps(o.then, `${p}.captain[${j}].then`)
    if (step.kind === 'path') { yield* walkSteps(step.trust, `${p}.path.trust`); yield* walkSteps(step.heart, `${p}.path.heart`) }
  }
}
