// What a crew's grown into over its fights (docs/rpg/definition.md §10), kept in the save as counts: story missions won, each Heroine's
// missions in each job, each pair's missions together, the pairs who've made their move, and the skill in each one's Chip. Everything
// a fight needs is worked out from these and her sheet as she goes in.
import type { Fight } from './battle'
import type { Own } from './contract'
import { ACT_FLOOR, crewLevel, partnerRank, practised, ranksOf, type Practice } from './growth'
import type { Sheet } from './sheet'
import { JOB_SKILLS, knows, type Ranks, type SkillId } from './skills'
import type { BackId } from './types'

export interface CrewBook {
  /** Story missions won. One crew level each. */
  missions: number
  /** Each Heroine's missions in each job, by her soul id. */
  practice: Readonly<Record<string, Practice>>
  /** Each pair's missions together, by `pairKey`. */
  together: Readonly<Record<string, number>>
  /** The pairs who've made their move before, so the first is only told once. */
  moved: readonly string[]
  /** The skill each has in her Chip. */
  chips: Readonly<Record<string, SkillId>>
}
export const NEW_CREW: CrewBook = { missions: 0, practice: {}, together: {}, moved: [], chips: {} }
export type Act = keyof typeof ACT_FLOOR
/** Two of them, either way round. */
export const pairKey = (a: string, b: string): string => [a, b].sort().join('+')

/** How far she's got in each job, as of this act. */
export const ranksFor = (book: CrewBook | undefined, her: string, act: Act = 1): Ranks => ranksOf(book?.practice[her] ?? {}, act)
/** The Chip opens once she has a skill in a job that isn't her own: a second rank anywhere but there (RG40). */
export const chipOpen = (ranks: Ranks, role: BackId): boolean => (Object.keys(JOB_SKILLS) as BackId[]).some((job) => job !== role && (ranks[job] ?? 0) >= 2)
/** What she could carry in her Chip (definition section 10): nothing until it's open, and then any skill she's learned in a job that
 * isn't her role. The Hangar offers exactly this, and the save takes exactly this (`canChip`). */
export const chipsFor = (ranks: Ranks, role: BackId): SkillId[] => !chipOpen(ranks, role) ? []
  : (Object.keys(JOB_SKILLS) as BackId[]).filter((job) => job !== role).flatMap((job) => JOB_SKILLS[job].filter((k) => knows(ranks, k)))

/** Everything about her a fight needs, from the book and her sheet: the crew's level, her ranks, her partners among those going, and
 * her Chip. */
export function ownOf(book: CrewBook | undefined, her: string, party: readonly string[], act: Act = 1, sheet?: Sheet): Own {
  const ranks = ranksFor(book, her, act), chip = book?.chips[her]
  const partners = Object.fromEntries(party.filter((o) => o !== her).flatMap((o) => {
    const k = pairKey(her, o), rank = partnerRank(book?.together[k] ?? 0)
    return rank ? [[o, { rank, ...(book?.moved.includes(k) && { moved: true }) }]] : []
  }))
  return {
    level: crewLevel(book?.missions ?? 0), ranks, ...(sheet && { sheet }), ...(Object.keys(partners).length && { partners }),
    ...(chip && knows(ranks, chip) && { rig: { chip } }),
  }
}

/** The book after a fight that's over: a mission in her job for everybody who went, won or lost, quicker in her own role, a mission
 * together for each pair of them, a level if it was a story mission and won (`won`: the save says which), whoever made a pair move, and
 * the Chip each went out with. */
export function grown(book: CrewBook = NEW_CREW, fight: Fight, who: Readonly<Record<string, string>>, won: boolean, moments: readonly { kind: string; by: string; whom?: string }[] = []): CrewBook {
  const practice: Record<string, Practice> = { ...book.practice }, together: Record<string, number> = { ...book.together }, chips: Record<string, SkillId> = { ...book.chips }
  const went = Object.entries(who)
  for (const [seat, her] of went) {
    const setup = fight.state.mission.units.find((u) => u.id === seat), job = setup?.back
    if (!job) continue
    practice[her] = practised(practice[her] ?? {}, job, fight.crew?.[seat]?.sheet?.role ?? job, true)
    const chip = setup?.rig?.chip
    if (chip) chips[her] = chip
  }
  for (let i = 0; i < went.length; i += 1) for (let j = i + 1; j < went.length; j += 1) { const k = pairKey(went[i]![1], went[j]![1]); together[k] = (together[k] ?? 0) + 1 }
  const moved = [...new Set([...book.moved, ...moments.flatMap((m) => (m.kind === 'first-pair' && m.whom ? [pairKey(m.by, m.whom)] : []))])]
  return { missions: book.missions + (won ? 1 : 0), practice, together, moved, chips }
}
/** A sortie: a mission together for each two of the four at the stations, so partners grow, and half a mission in her own job for each,
 * as anybody on the ship earns (definition section 10). The crew's level comes from the ground (docs/bridge.md, "What it takes, and what
 * comes back"). `roles` is each one's own job, where it's known. */
export function flown(book: CrewBook = NEW_CREW, heroines: readonly string[], roles: Readonly<Record<string, BackId | undefined>> = {}): CrewBook {
  const together: Record<string, number> = { ...book.together }, practice: Record<string, Practice> = { ...book.practice }
  for (let i = 0; i < heroines.length; i += 1) for (let j = i + 1; j < heroines.length; j += 1) { const k = pairKey(heroines[i]!, heroines[j]!); together[k] = (together[k] ?? 0) + 1 }
  for (const her of heroines) { const role = roles[her]; if (role) practice[her] = practised(practice[her] ?? {}, role, role, false) }
  return { ...book, together, practice }
}
/** Whether she can carry that skill in her Chip, as of this act: one the Hangar would offer her (`chipsFor`). */
export const canChip = (book: CrewBook | undefined, her: string, skill: SkillId, role: BackId, act: Act = 1): boolean => chipsFor(ranksFor(book, her, act), role).includes(skill)
