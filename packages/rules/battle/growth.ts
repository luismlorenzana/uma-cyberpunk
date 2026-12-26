// How a crew grows (docs/rpg/definition.md §10): one level for everybody, and job ranks of her own. Pure sums, so the save keeps
// only the counts.
import { JOB_SKILLS, type Rank, type Ranks } from './skills'
import type { BackId } from './types'

export const CREW_MOST = 20
/** What each crew level gives, from the second. Mostly room: a tile to land on, a part on the shelf, more to carry. Twice in the
 * whole game it's health. */
export type Gain = 'landing' | 'shelf' | 'carry' | 'health'
export const GAINS: readonly Gain[] = ['landing', 'shelf', 'landing', 'carry', 'shelf', 'landing', 'health', 'landing', 'carry', 'shelf', 'landing', 'shelf', 'landing', 'carry', 'health', 'landing', 'shelf', 'landing', 'carry']
/** One level a story mission. */
export const crewLevel = (missions: number): number => Math.min(CREW_MOST, 1 + Math.max(0, Math.floor(missions)))
/** All that a level has given so far. */
export function crewHas(level: number): Record<Gain, number> {
  const sum: Record<Gain, number> = { landing: 0, shelf: 0, carry: 0, health: 0 }
  for (const g of GAINS.slice(0, Math.max(0, Math.min(CREW_MOST, level) - 1))) sum[g] += 1
  return sum
}

/** Missions in a job before each rank. */
export const RANK_AT: readonly number[] = [0, 3, 7, 12, 18]
/** Nobody met late is behind: every job of hers starts here, by the act she's met in. */
export const ACT_FLOOR: Readonly<Record<1 | 2 | 3 | 4, Rank>> = { 1: 1, 2: 1, 3: 2, 4: 3 }
/** She learns her own job half as fast again, and whoever stays aboard learns half as much. */
export const OWN_JOB = 1.5
export const ABOARD = 0.5
export type Practice = Readonly<Partial<Record<BackId, number>>>
/** Missions together before each partner rank. It's the missions and nothing else: no tier moves it, and it moves no tier. */
export const PARTNER_AT: readonly number[] = [2, 6, 12]
export const partnerRank = (missions: number): 0 | 1 | 2 | 3 => PARTNER_AT.filter((n) => missions >= n).length as 0 | 1 | 2 | 3
/** After a mission. `role` is where she's quickest to learn. */
export const practised = (was: Practice, job: BackId, role: BackId, went: boolean): Practice => ({ ...was, [job]: (was[job] ?? 0) + (went ? 1 : ABOARD) * (job === role ? OWN_JOB : 1) })
export const ranksOf = (practice: Practice, act: 1 | 2 | 3 | 4): Ranks => Object.fromEntries((Object.keys(JOB_SKILLS) as BackId[]).map((job) => [job, Math.max(ACT_FLOOR[act], RANK_AT.filter((n) => (practice[job] ?? 0) >= n).length)]))
