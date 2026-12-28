// docs/story.md, "The two sides of the shared record". Read the current save without changing it.
import type { Sides } from '@luismlorenzana/uma-kit/game'
import { closestShare, isFree, type LifeState } from '@luismlorenzana/uma-life'
import type { RpgState } from '@cyber/rules/battle'

export default {
  heart: ({ state }) => closestShare(state.life as LifeState, 1),
  deed: ({ state }) => {
    const { won } = state.rpg as RpgState
    const wins = Object.values(won).filter(count => count > 0).length
    return Math.min(1, wins / 3)
  },
  free: ({ state }) => isFree(state.life as LifeState) && !(state.rpg as RpgState).fight,
} satisfies Sides
