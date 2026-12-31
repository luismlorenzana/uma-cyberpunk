// What a mission is on screen, apart from its rules: its place, its goal in words, what's said on the channel and when, and
// how it ends. One file a mission, so the battle screen knows none of them by name.
import type { Ending, Forecast, Mission, Played, State, Turn } from '@cyber/rules/battle'
import type { Place } from '../board/builder'
import type { Reveal } from '../board/scene'
import type { Seat } from '../cast'
import { DRY_LOCK } from './dry-lock'
import { LAST_LIFT } from './last-lift'
import { CHALLENGE, CONDUCTOR, HOLD, LAST_WAY } from './leads'
import { SHIFT_CHANGE } from './shift-change'
import { APPROACH, CAGE_CAR, FAR_SIDE, GATE, RELAY, RELAY_3, ROOFS, SCRAPYARD, SWEEP, SWEEP_3, TANKS } from './operations'
import { CAPITALS, HUSHES, QUEENS } from './last'
import { HERALD_STAGINGS } from './heralds'
import { LIEUTENANT_STAGINGS } from './lieutenants'

/** Something said on the channel, and the seat it comes from. */
export interface Line { who: string; says: string }
/** A line to say, by its name. `who` when it depends on who's there. */
export type Say = string | { line: string; who: string }
export interface Staging {
  title: string
  /** Before it starts. */
  intro: string
  /** What people are called in this place, when it isn't what they're carrying. */
  names?: Readonly<Record<string, Partial<Seat>>>
  /** Its place, dressed as wherever the story's fighting it: a system's id, or nothing outside the story. */
  build: (m: Mission, system?: string) => Place
  reveal: Reveal
  /** The channel: one short line the first time something matters, eight words at most (§5). Only the invented fight says these. */
  lines: Readonly<Record<string, Line>>
  /** Which of them her own story has, and what each is called there. She says that instead. */
  pieces?: Readonly<Record<string, string>>
  /** What's worth saying before anybody moves, ahead of `start`. */
  opens?(s: State): Say[]
  /** What there is to say about a turn she's only looking at. */
  onLook(s: State, turn: Turn, cast: Forecast | null): Say[]
  /** What there is to say about turns that have just been played. */
  onPlayed(played: readonly Played[]): Say[]
  /** The goal, and how long there is. `off` once a big attack's been stopped. */
  goal(s: State, off: boolean): { want: string; now: string }
  /** 0 to 1: how close it is to going wrong. The music follows it. */
  tension(s: State): number
  /** A hum under the music, that climbs with it. */
  hums?: true
  /** The first fight (docs/rpg/definition.md §5): it shows only what it teaches, who to strike and from where, so no answer line, no
   * Charge small print, no number on a crewmate joining in, and no word on the count once it's won. */
  first?: true
  /** What's on the turn strip that isn't anybody's turn, by its id. */
  cards?: Readonly<Record<string, string>>
  won: { title: string; text: string }
  /** The last word, and what the player says to it. */
  last: { line: string; button: string }
  lost(ending: Extract<Ending, { won: false }>): { title: string; text: string }
}

export const STAGINGS: Readonly<Record<string, Staging>> = {
  'last-lift': LAST_LIFT, 'shift-change': SHIFT_CHANGE, 'dry-lock': DRY_LOCK, 'the-challenge': CHALLENGE, 'the-last-way': LAST_WAY, 'the-conductor': CONDUCTOR,
  // Operations (docs/operations.md)
  'the-sweep': SWEEP, 'the-roofs': ROOFS, 'the-cage-car': CAGE_CAR, 'the-relay': RELAY, 'the-sweep-3': SWEEP_3, 'the-relay-3': RELAY_3, 'the-gate': GATE, 'the-far-side': FAR_SIDE, 'the-approach': APPROACH,
  // Every people's Lieutenant, every pair's Herald, and the last foes (docs/foes.md)
  ...LIEUTENANT_STAGINGS, ...HERALD_STAGINGS,
  ...CAPITALS, ...QUEENS, ...HUSHES,
  // Contracts (docs/rpg/definition.md §3)
  'contract-scrapyard': SCRAPYARD, 'contract-hold': HOLD, 'contract-tanks': TANKS,
}
export function stagingOf(id: string): Staging { const s = STAGINGS[id]; if (!s) throw new Error(`${id} has no staging`); return s }
