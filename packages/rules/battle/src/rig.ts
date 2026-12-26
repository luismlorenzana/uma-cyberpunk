// What a rig is made of, and what it makes of her (docs/rpg/definition.md §8). Five slots, each with a weight, and what she
// carries decides how she moves. Every number for parts is here.
import { ARMS } from './tuning'
import type { ArmId, BackId, CoreId, LegsId, Rig, UnitSetup } from './types'

export const CORES: Readonly<Record<CoreId, { hp: number; weight: number; /** Charge she starts with, on top. */ charge?: number }>> = {
  light: { hp: 24, weight: 2 }, frame: { hp: 30, weight: 3 }, plated: { hp: 40, weight: 5 }, reactor: { hp: 22, weight: 4, charge: 1 },
}
export const LEGS: Readonly<Record<LegsId, { hp: number; move: number; weight: number; /** Nobody shoves her, and her long guns reach further. */ steady?: true; reach?: number; /** Above the ground: live water doesn't touch her, and nothing low hides her. */ hovers?: true }>> = {
  walkers: { hp: 14, move: 4, weight: 2 }, runners: { hp: 8, move: 5, weight: 2 }, anchors: { hp: 20, move: 3, weight: 4, steady: true, reach: 1 }, hovers: { hp: 10, move: 4, weight: 3, hovers: true },
}
export const BACKS: Readonly<Record<BackId, { weight: number }>> = { bulwark: { weight: 3 }, thruster: { weight: 2 }, launcher: { weight: 4 }, deck: { weight: 2 }, med: { weight: 2 } }
export const ARM_WEIGHT: Readonly<Partial<Record<ArmId, number>>> = { rifle: 3, 'machine-gun': 3, scattergun: 3, blade: 2, maul: 4, shield: 3 }
const ARM_HP = 12

/** What she can carry, and where the classes change over. */
export const CARRY = 15
const LIGHT_TO = 0.6, MEDIUM_TO = 0.85
export type WeightClass = 'light' | 'medium' | 'heavy'
export const CLASSES: Readonly<Record<WeightClass, { move: number; every: number; climb: number }>> = { light: { move: 1, every: 90, climb: 2 }, medium: { move: 0, every: 100, climb: 1 }, heavy: { move: -1, every: 112, climb: 1 } }

export function weigh(rig: Rig): { weight: number; class: WeightClass; over: boolean } {
  const weight = CORES[rig.core].weight + LEGS[rig.legs].weight + BACKS[rig.back].weight + (rig.left ? ARM_WEIGHT[rig.left] ?? 0 : 0) + (rig.right ? ARM_WEIGHT[rig.right] ?? 0 : 0), share = weight / CARRY
  return { weight, class: share <= LIGHT_TO ? 'light' : share <= MEDIUM_TO ? 'medium' : 'heavy', over: weight > CARRY }
}
/** Why she can't go out in it, or null when she can. */
export function unfit(rig: Rig): string | null {
  if (weigh(rig).over) return 'That’s more than she can carry.'
  return [rig.left, rig.right].some((a) => a && ARMS[a].weapon) ? null : 'She’d have nothing to strike with.'
}

/** Her setup with that rig on. Where she stands and when she starts are the mission's. */
export function rigged(base: UnitSetup, rig: Rig): UnitSetup {
  const core = CORES[rig.core], legs = LEGS[rig.legs], { class: weight } = weigh(rig), c = CLASSES[weight]
  return {
    ...base, rig, back: rig.back, arms: { left: rig.left, right: rig.right },
    hp: { core: core.hp, left: ARM_HP, right: ARM_HP, legs: legs.hp }, charge: base.charge + (core.charge ?? 0),
    move: legs.move + c.move, every: c.every, climb: rig.back === 'thruster' ? 3 : c.climb,
    ...(legs.steady || weight === 'heavy' ? { steady: true as const } : {}), ...(legs.reach && { reach: legs.reach }), ...(legs.hovers && { hovers: true as const }), ...(weight === 'heavy' && { bulky: true as const }),
  }
}
