// What she's learned (docs/rpg/definition.md §10). Five skills in each of the five jobs, one a rank. She has those of the unit on
// her back, as far as she's got in it, and one more from any job in her Chip. What each does is where it happens: in `strike.ts`,
// `reach.ts` and `turn.ts`.
import { distance, fromSide, setupOf, unitOf } from './board'
import { reachMore } from './sheet'
import type { BackId, From, Rig, State, Tile, Unit, UnitSetup } from './types'

export const JOB_SKILLS = {
  bulwark: ['wall', 'far-cover', 'free-bash', 'unflanked', 'not-today'],
  thruster: ['jump', 'slip', 'plunge', 'after-break', 'drop-in'],
  launcher: ['watch', 'steady-aim', 'through', 'high-ground', 'call-it'],
  deck: ['jam', 'lock', 'take-over', 'far-hands', 'blackout'],
  med: ['mend', 'raise', 'after-mend', 'gives-charge', 'field-bay'],
} as const satisfies Record<BackId, readonly string[]>
export type SkillId = (typeof JOB_SKILLS)[BackId][number]
/** `bash` isn't learned: whoever wears a shield arm has it. */
export type Skill = SkillId | 'bash'
export type Rank = 0 | 1 | 2 | 3 | 4 | 5
/** How far she's got in each job. */
export type Ranks = Readonly<Partial<Record<BackId, Rank>>>

/** What the unit on her back does before anybody's counting ranks: the first missions, where a skill nobody's been shown
 * would be one thing too many. */
const PLAIN: Readonly<Record<BackId, readonly Skill[]>> = { bulwark: ['wall'], thruster: [], launcher: [], deck: ['jam'], med: ['mend', 'raise'] }
export const skillsOf = (setup: UnitSetup): readonly Skill[] => setup.skills ?? (setup.back ? PLAIN[setup.back] : [])
export const has = (s: State, id: string, skill: Skill): boolean => skillsOf(setupOf(s.mission, id)).includes(skill)

export const jobOf = (skill: SkillId): BackId => (Object.keys(JOB_SKILLS) as BackId[]).find((job) => (JOB_SKILLS[job] as readonly string[]).includes(skill))!
export const knows = (ranks: Ranks, skill: SkillId): boolean => (JOB_SKILLS[jobOf(skill)] as readonly string[]).indexOf(skill) < (ranks[jobOf(skill)] ?? 0)
/** Everything she can do in that rig. */
export const skillsIn = (rig: Rig, ranks: Ranks): Skill[] => [...new Set<Skill>([
  ...JOB_SKILLS[rig.back].slice(0, ranks[rig.back] ?? 0), ...(rig.chip && knows(ranks, rig.chip) ? [rig.chip] : []), ...([rig.left, rig.right].includes('shield') ? ['bash' as const] : []),
])]

/** Which side of her somebody on that tile is on, as far as it matters. Whoever's dug in has no sides, only a front and a back. */
export function sideOn(s: State, target: Unit, where: Tile): From {
  const from = fromSide(target, where)
  return (from === 'left' || from === 'right') && target.still && has(s, target.id, 'unflanked') ? 'front' : from
}
/** How far her hands reach across the board: jamming, locking, throwing a switch. */
export const handsOf = (s: State, id: string, reach: number): number => (has(s, id, 'jam') || has(s, id, 'lock') || has(s, id, 'take-over') ? reach + (has(s, id, 'far-hands') ? 2 : 0) + reachMore(setupOf(s.mission, id).wit) : 0)
/** Used up for the mission. */
export const spentOnce = (s: State, id: string, what: string): boolean => unitOf(s, id).once.includes(what)
export const within = (a: Tile, b: Tile, n: number): boolean => distance(a, b) <= n
