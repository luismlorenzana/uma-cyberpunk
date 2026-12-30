// The Crew Book (docs/life.md, "The Crew Book"): the ship's record of who's aboard, and what's between them (the canon's
// `games/cyberpunk/hub.md`, "The ship"). Between two of the crew it's the missions they've fought together, and the partner rank those
// make, which does something in every fight (definition section 10).
import { pairKey, partnerRank, type CrewBook } from '@cyber/rules/battle'

export interface Tie { a: string; b: string; missions: number; rank: 1 | 2 | 3 }
/** What each partner rank does in a fight, in the Crew Book's own words. */
export const RANK_DOES: Readonly<Record<1 | 2 | 3, string>> = { 1: 'Join each other’s strikes in full', 2: 'Cover each other once a mission, for nothing', 3: 'A move of their own' }

/** Every tie between two of those aboard that's come to anything, the closest first. */
export function tiesOf(book: CrewBook | undefined, aboard: readonly string[]): Tie[] {
  const out: Tie[] = []
  for (let i = 0; i < aboard.length; i += 1) for (let j = i + 1; j < aboard.length; j += 1) {
    const missions = book?.together[pairKey(aboard[i]!, aboard[j]!)] ?? 0, rank = partnerRank(missions)
    if (rank) out.push({ a: aboard[i]!, b: aboard[j]!, missions, rank })
  }
  return out.sort((x, y) => y.rank - x.rank || y.missions - x.missions)
}
