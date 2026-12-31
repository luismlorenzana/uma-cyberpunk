// What a rig is made of, and what it makes of her (docs/rpg/definition.md §8). Five slots with a weight, and a
// Chip that has none. What she carries decides how she moves. Every number for parts is here.
import { crewHas } from './growth'
import { carryMore, PLAIN_STATS, quickWitted, speedShare, staminaShare, type Sheet } from './sheet'
import { knows, skillsIn, type Ranks } from './skills'
import { ARMS, IN_STEP, MARKS } from './tuning'
import type { ArmId, BackId, CoreId, LegsId, Mark, Part, Rig, UnitSetup } from './types'

export const CORES: Readonly<Record<CoreId, { hp: number; weight: number; /** Charge she starts with, on top. */ charge?: number }>> = {
  light: { hp: 24, weight: 2 }, frame: { hp: 30, weight: 3 }, plated: { hp: 40, weight: 5 }, reactor: { hp: 22, weight: 4, charge: 1 },
}
export const LEGS: Readonly<Record<LegsId, { hp: number; move: number; weight: number; /** Nobody shoves her, and her long guns reach further. */ steady?: true; reach?: number; /** Above the ground: live water doesn't touch her, and nothing low hides her. */ hovers?: true }>> = {
  walkers: { hp: 14, move: 4, weight: 2 }, runners: { hp: 8, move: 5, weight: 2 }, anchors: { hp: 20, move: 3, weight: 4, steady: true, reach: 1 }, hovers: { hp: 10, move: 4, weight: 3, hovers: true },
}
export const BACKS: Readonly<Record<BackId, { weight: number }>> = { bulwark: { weight: 3 }, thruster: { weight: 2 }, launcher: { weight: 4 }, deck: { weight: 2 }, med: { weight: 2 } }
export const ARM_WEIGHT: Readonly<Partial<Record<ArmId, number>>> = { rifle: 3, 'machine-gun': 3, scattergun: 3, blade: 2, maul: 4, flamer: 4, lance: 4, shield: 3 }
const ARM_HP = 12

/** What she can carry, and where the classes change over. */
export const CARRY = 15
const LIGHT_TO = 0.6, MEDIUM_TO = 0.85
export type WeightClass = 'light' | 'medium' | 'heavy'
export const CLASSES: Readonly<Record<WeightClass, { move: number; every: number; climb: number }>> = { light: { move: 1, every: 90, climb: 2 }, medium: { move: 0, every: 100, climb: 1 }, heavy: { move: -1, every: 112, climb: 1 } }

/** What the crew's level and she herself bring to any rig. */
export interface Grown {
  level?: number
  ranks?: Ranks
  sheet?: Sheet
  /** Who of the others here she's partners with, by seat, and who she's made a pair move with before. */
  partners?: UnitSetup['partners']
  moved?: UnitSetup['moved']
  /** What's lit between you. */
  perks?: UnitSetup['perks']
}
/** How much she can carry: the base, the crew level's carry and her Power (definition section 8). The Hangar weighs against this too. */
export const carryOf = ({ level = 1, sheet }: Grown = {}) => CARRY + crewHas(level).carry + (sheet ? carryMore(sheet.stats) : 0)

export function weigh(rig: Rig, grown: Grown = {}): { weight: number; class: WeightClass; over: boolean } {
  const weight = CORES[rig.core].weight + LEGS[rig.legs].weight + BACKS[rig.back].weight + (rig.left ? ARM_WEIGHT[rig.left] ?? 0 : 0) + (rig.right ? ARM_WEIGHT[rig.right] ?? 0 : 0), most = carryOf(grown), share = weight / most
  return { weight, class: share <= LIGHT_TO ? 'light' : share <= MEDIUM_TO ? 'medium' : 'heavy', over: weight > most }
}
/** Why she can't go out in it, or null when she can. */
export function unfit(rig: Rig, grown: Grown = {}): string | null {
  if (weigh(rig, grown).over) return 'That’s more than she can carry.'
  if ([rig.left, rig.right].some((a) => a && ARMS[a].both) && rig.left && rig.right) return 'That takes both her arms.'
  if (rig.chip && !knows(grown.ranks ?? {}, rig.chip)) return 'She hasn’t learned that yet.'
  return [rig.left, rig.right].some((a) => a && ARMS[a].weapon) ? null : 'She’d have nothing to strike with.'
}

/** That rig, or the nearest to it she can carry: a lighter Core first, then plain Legs, then without the second arm. */
export function eased(rig: Rig, grown: Grown = {}): Rig {
  const steps: ((r: Rig) => Rig)[] = [(r) => ({ ...r, core: 'light' }), (r) => ({ ...r, legs: 'walkers' }), (r) => (r.right && ARMS[r.right].weapon ? { ...r, left: null } : { ...r, right: null })]
  let next = rig
  for (const step of steps) { if (!weigh(next, grown).over) break; next = step(next) }
  return next
}

/** Her setup with that rig on. Where she stands and when she starts are the mission's. */
export function rigged(base: UnitSetup, rig: Rig, grown: Grown = {}): UnitSetup {
  const core = CORES[rig.core], legs = LEGS[rig.legs], { class: weight } = weigh(rig, grown), c = CLASSES[weight], inStep = !!grown.perks?.dating, more = crewHas(grown.level ?? 1).health + (inStep ? IN_STEP : 0), { sheet } = grown, stats = sheet?.stats ?? PLAIN_STATS
  const takes = (hp: number, part: Part) => Math.round(hp * MARKS[rig.marks?.[part] ?? 1] * staminaShare(stats)) + more
  const starts = base.charge + (core.charge ?? 0) + (sheet?.habit === 'comes-ready' ? 1 : 0) + (inStep ? 1 : 0)
  return {
    ...base, rig, back: rig.back, arms: { left: rig.left, right: rig.right },
    hp: { core: takes(core.hp, 'core'), left: takes(ARM_HP, 'left'), right: takes(ARM_HP, 'right'), legs: takes(legs.hp, 'legs') }, charge: sheet && quickWitted(stats.wit) ? Math.max(2, starts) : starts,
    move: legs.move + c.move, every: Math.round(c.every * speedShare(stats)), climb: (rig.back === 'thruster' ? 3 : c.climb) + (sheet?.habit === 'climber' ? 1 : 0),
    ...(grown.partners && { partners: grown.partners }), ...(grown.moved && { moved: grown.moved }), ...(grown.perks && { perks: grown.perks }),
    ...(sheet && { signature: sheet.signature, habit: sheet.habit, guts: stats.guts, wit: stats.wit, ...(sheet.habit === 'first-in' && { first: 0 }) }),
    ...(rig.marks && { marks: { left: rig.marks.left ?? 1, right: rig.marks.right ?? 1 } }), ...(grown.ranks && { skills: skillsIn(rig, grown.ranks) }),
    ...(legs.steady || weight === 'heavy' ? { steady: true as const } : {}), ...(legs.reach && { reach: legs.reach }), ...(legs.hovers && { hovers: true as const }), ...(weight === 'heavy' && { bulky: true as const }),
  }
}

/** Somebody of theirs, or a whole patrol, at a later Mark: the same woman, with parts that have kept up. */
export const atMark = (setup: UnitSetup, mark: Mark): UnitSetup => ({ ...setup, marks: { left: mark, right: mark }, hp: Object.fromEntries(Object.entries(setup.hp).map(([part, hp]) => [part, Math.round(hp * MARKS[mark])])) as Record<Part, number> })
