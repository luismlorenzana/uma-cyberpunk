// A Heroine in five facts (docs/rpg/definition.md §9): her role, her stats, her habit, her signature and her people. It's data, from
// the pack, and the rules do the rest. Nothing here knows a name.
import { distance, setupOf, unitOf, at, sideOf, standing } from './board'
import { JOB_SKILLS } from './skills'
import type { BackId, Shape, Signature, State, Twist } from './types'

export const STATS = ['speed', 'stamina', 'power', 'guts', 'wit'] as const
export type Stat = (typeof STATS)[number]
export type Stats = Readonly<Record<Stat, number>>
/** Everybody's add up to this, from 1 to 5 each. Three is ordinary. */
export const STAT_TOTAL = 15
const USUAL = 3, LEAST = 1, MOST = 5
export const PLAIN_STATS: Stats = { speed: USUAL, stamina: USUAL, power: USUAL, guts: USUAL, wit: USUAL }
/** What a point is worth: how much sooner her turn comes, how much more each part takes, and how much less a Cover costs her. */
const SOONER = 0.04, TOUGHER = 0.06, HARDER = 0.1
export const speedShare = ({ speed }: Stats): number => 1 - SOONER * (speed - USUAL)
export const staminaShare = ({ stamina }: Stats): number => 1 + TOUGHER * (stamina - USUAL)
export const carryMore = ({ power }: Stats): number => power - USUAL
export const coverShare = (guts = USUAL): number => 1 - HARDER * (guts - USUAL)
/** At the top of these two she gets something nobody else has: she lives through one Core break, or she starts with two Charge. */
export const hangsOn = (guts = USUAL): boolean => guts >= MOST
export const quickWitted = (wit = USUAL): boolean => wit >= MOST
export const reachMore = (wit = USUAL): number => wit - USUAL

/** Twenty ways of fighting, four of each kind. What each does is where it happens. */
export const HABITS = {
  moving: ['first-off', 'from-a-friend', 'climber', 'cornered'],
  hitting: ['looks-down', 'catches-still', 'in-company', 'first-mark'],
  holding: ['one-for-free', 'eyes-behind', 'comes-ready', 'holds-on'],
  timing: ['patient', 'on-a-roll', 'first-in', 'for-her-partner'],
  ground: ['fireproof', 'sees-through', 'live-wire', 'knows-the-door'],
} as const
export type HabitId = (typeof HABITS)[keyof typeof HABITS][number]
const ALL_HABITS: readonly string[] = Object.values(HABITS).flat()
export const does = (s: State, id: string, habit: HabitId): boolean => setupOf(s.mission, id).habit === habit
export const ABOVE = 1.15, STILL = 1.2, EACH_FRIEND = 0.1, UNHURT = 1.2, PATIENT = 0.6, ROLL = 20

/** How much further she goes this turn than her rig does. */
export function strideOf(s: State, id: string): number {
  const u = unitOf(s, id), { habit, hp } = setupOf(s.mission, id)
  if (habit === 'first-off') return u.begun ? 0 : 1
  if (habit === 'from-a-friend') return standing(s).some((o) => o.id !== id && sideOf(s, o.id) === sideOf(s, id) && !setupOf(s.mission, o.id).fixed && distance(at(o), at(u)) === 1) ? 1 : 0
  return habit === 'cornered' && u.hp.core < hp.core / 2 ? 2 : 0
}

export const SHAPES: readonly Shape[] = ['line', 'cone', 'ring', 'leap', 'throw', 'swap', 'pull', 'push', 'mark', 'field']
export const TWISTS: readonly Twist[] = ['arms', 'legs', 'bare', 'spill', 'burn', 'soak', 'sooner', 'later', 'shelter', 'mend']

export interface Sheet {
  /** Her soul's id, the same in every game. */
  id: string
  /** What she's quickest to learn. Any rig fits her. */
  role: BackId
  stats: Stats
  habit: HabitId
  signature: Signature
  /** Her five, and the five they're sisters to. */
  party: string
  sister?: string
}
/** What's wrong, and which rule it breaks: one sheet's own (`stats`, `role`, `habit`, `signature`), two sheets alike (`twin`, `copy`), a
 * party's (`shapes`; `count` when it hasn't five sheets yet), or the cast's (`roles`). */
export type SheetRule = 'stats' | 'role' | 'habit' | 'signature' | 'twin' | 'copy' | 'shapes' | 'count' | 'roles'
export interface SheetProblem { id: string; says: string; rule: SheetRule }

/** Everything wrong with a cast's sheets, so nobody's a copy of anybody else. Run on the pack before it's released. */
export function checkCast(cast: readonly Sheet[]): SheetProblem[] {
  const found: SheetProblem[] = [], say = (id: string, says: string, rule: SheetRule) => { found.push({ id, says, rule }) }
  const by = <T>(of: (h: Sheet) => T) => { const out = new Map<T, Sheet[]>(); for (const h of cast) out.set(of(h), [...(out.get(of(h)) ?? []), h]); return out }
  for (const h of cast) {
    const n = STATS.map((k) => h.stats[k])
    if (n.some((v) => !Number.isInteger(v) || v < LEAST || v > MOST)) say(h.id, `her stats aren't all from ${LEAST} to ${MOST}`, 'stats')
    else if (n.reduce((a, b) => a + b, 0) !== STAT_TOTAL) say(h.id, `her stats don't add up to ${STAT_TOTAL}`, 'stats')
    else if ([Math.max(...n), Math.min(...n)].some((v) => n.filter((k) => k === v).length !== 1)) say(h.id, 'she needs one stat above the rest and one below them', 'stats')
    if (!(h.role in JOB_SKILLS)) say(h.id, `there's no role called "${h.role}"`, 'role')
    if (!ALL_HABITS.includes(h.habit)) say(h.id, `there's no habit called "${h.habit}"`, 'habit')
    if (!SHAPES.includes(h.signature.shape) || !TWISTS.includes(h.signature.twist)) say(h.id, 'her signature isn’t one of the shapes and one of the twists', 'signature')
  }
  for (const [id, same] of by((h) => h.id)) if (same.length > 1) say(id, 'she has more than one sheet', 'twin')
  for (const same of by((h) => `${h.signature.shape}/${h.signature.twist}/${h.habit}`).values()) for (const h of same.slice(1)) say(h.id, `she has the same signature and habit as ${same[0]!.id}`, 'copy')
  for (const [party, five] of by((h) => h.party)) {
    if (five.length !== 5) say(party, `there are ${five.length} in it, not five`, 'count')
    if (new Set(five.map((h) => h.signature.shape)).size !== five.length) say(party, 'two of them have signatures of the same shape', 'shapes')
  }
  const roles = by((h) => h.role)
  for (const role of Object.keys(JOB_SKILLS) as BackId[]) { const n = roles.get(role)?.length ?? 0; if (n !== cast.length / 5) say(role, `there are ${n} of them, not a fifth of everybody`, 'roles') }
  return found
}
