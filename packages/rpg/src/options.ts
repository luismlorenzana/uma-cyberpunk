import { at, fromSide, sideOf, standing } from './board'
import { armedWith, reachable, reaches, weaponOf, type Step } from './reach'
import { showing } from './strike'
import type { ArmSide, From, Part, State } from './types'

/** One way for her to strike someone: where from, with which arm, and what she could aim at from there. */
export interface Option extends Step { target: string; arm: ArmSide; from: From; parts: Part[] }

/** Every way she could strike this turn, the least walking first. */
export function strikes(s: State, id: string, target?: string): Option[] {
  const side = sideOf(s, id), arms = armedWith(s, id)
  const foes = standing(s).filter((u) => sideOf(s, u.id) !== side && (!target || u.id === target))
  return reachable(s, id).flatMap((step) => foes.flatMap((f) => arms.flatMap((arm): Option[] => {
    if (!reaches(s, weaponOf(s, id, arm)!, step.to, at(f))) return []
    const from = fromSide(f, step.to)
    return [{ ...step, target: f.id, arm, from, parts: showing(f, from) }]
  }))).sort((a, b) => a.path.length - b.path.length)
}

/** The tile a tap on an enemy proposes: the nearest she can strike from. Finding a better side is the game (RG2). */
export const nearestStrike = (s: State, id: string, target: string): Option | null => strikes(s, id, target)[0] ?? null
