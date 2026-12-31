// docs/story.md, "The two sides of the shared record". Read the current save without changing it.
import type { Sides } from '@luismlorenzana/uma-kit/game'
import { closestShare, isFree, type LifeState } from '@luismlorenzana/uma-life'
import { SYSTEMS, type RpgState } from '@cyber/rules/battle'
import type { StoryState } from '@luismlorenzana/uma-engine'

/** The deed side's two halves (the canon's `pages/soul.md`, the six sides): the systems freed, and the acts. */
export const CAPITAL_SHARE = 1 / 10, ACT_SHARE = 1 / 8
const played = (story: StoryState | undefined, scene: RegExp) => !!story?.played.some((p) => scene.test(p.scene))
const beaten = (rpg: RpgState | undefined, board: string) => (rpg?.won[board] ?? 0) > 0
/**
 * Each act's mark: a pair boarded (Act I), the reveal (Act II), a pair's homecoming (Act III), and the first node freed (Act IV), so its
 * scene plays before the ending, not on top of it. The record reads the save as it stands, without the pack, so a capital or a node is
 * freed once the fight that frees it is won: its Herald, or its outer Queen.
 */
export function deedOf(rpg: RpgState | undefined, story: StoryState | undefined): number {
  const capitals = SYSTEMS.filter((system) => beaten(rpg, `capital-${system}`) || played(story, new RegExp(`^home/${system}/capital$`))).length
  const acts = [
    played(story, /^pair\/\d+\/boarding\/scene$/),
    played(story, /^story\/reveal(\/|$)/),
    played(story, /^pair\/\d+\/homecoming(\/|$)/),
    SYSTEMS.some((system) => beaten(rpg, `queen-${system}-outer`)),
  ].filter(Boolean).length
  return Math.min(1, capitals * CAPITAL_SHARE + acts * ACT_SHARE)
}

export default {
  heart: ({ state }) => closestShare(state.life as LifeState, 1),
  deed: ({ state }) => deedOf(state.rpg as RpgState | undefined, state.story as StoryState | undefined),
  free: ({ state }) => isFree(state.life as LifeState) && !(state.rpg as RpgState).fight,
} satisfies Sides
