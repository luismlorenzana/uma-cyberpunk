// Every number the rules use (docs/rpg/definition.md §4 and §8). Change one here and the forecast, the result, the AI and
// the page all follow.
import type { Arm, ArmId, From } from './types'

export const CHARGE_MAX = 3
/** A turn without a strike earns this much more. */
export const HOLD_CHARGE = 1
/** Holding on the spot brings her next turn this much sooner. */
export const HOLD_SOONER = 0.75
/** Broken Legs bring it this much later, and leave her one step. */
export const LAME_LATER = 1.25
export const LAME_MOVE = 1

export const FROM_SHARE: Readonly<Record<From, number>> = { front: 1, left: 1.25, right: 1.25, back: 1.5 }
/** Each level above her, up to the most; and the one step down for being below. */
export const HEIGHT_SHARE = 0.25
export const HEIGHT_MOST = 0.5
export const BELOW_SHARE = -0.25
export const SHIELD_SHARE = 0.5
export const COVER_SHARE = 0.5
export const JOIN_SHARE = 0.5
export const JOINERS = 2
export const CHARGED_COST = 1
/** How far a lunge goes past where she could walk. */
export const LUNGE = 2
/** Opening a Collar takes this much, so somebody has to have saved it. */
export const OPEN_COST = 2
/** How soon a freed woman gets her first turn. */
export const FREED_SOON = 20
/** A long gun reaches one tile further for each level above its target. */
export const LONG_FROM = 4

export const ARMS: Readonly<Record<ArmId, Arm>> = {
  rifle: { weapon: { power: 10, range: [2, 4], pattern: 'one', charged: 'pin' } },
  'machine-gun': { weapon: { power: 5, range: [1, 3], pattern: 'all', charged: 'hose' } },
  blade: { weapon: { power: 14, range: [1, 1], pattern: 'one', charged: 'lunge' } },
  /** What a dockhand's work rig lifts crates with. */
  loader: { weapon: { power: 9, range: [1, 1], pattern: 'one' } },
  shield: { shield: true },
  plate: { shield: true },
  /** Only ever fires as a count. */
  cannon: {},
}
