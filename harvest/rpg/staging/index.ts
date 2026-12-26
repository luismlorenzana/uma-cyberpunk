// What a mission is on screen, apart from its rules: its place, its goal in words, what's said on the channel and when, and
// how it ends. One file a mission, so the battle screen knows none of them by name.
import type { Ending, Forecast, Mission, Played, State, Turn } from '@cyber/rules-battle'
import type { Place } from '../board/builder'
import type { Reveal } from '../board/scene'
import { DRY_LOCK } from './dry-lock'
import { LAST_LIFT } from './last-lift'
import { SHIFT_CHANGE } from './shift-change'

export interface Line { who: string; says: string }
/** A line to say, by its name. `who` when it depends on who's there. */
export type Say = string | { line: string; who: string }
export interface Staging {
  title: string
  /** Before it starts. */
  intro: string
  /** The mission's seats and whose they are, in the slice. A seat with no Heroine isn't in the report. */
  who: Readonly<Record<string, string>>
  build: (m: Mission) => Place
  reveal: Reveal
  /** The channel: one short line the first time something matters, eight words at most (§5). Stand-ins until the story's own. */
  lines: Readonly<Record<string, Line>>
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
  /** What's on the turn strip that isn't anybody's turn, by its id. */
  cards?: Readonly<Record<string, string>>
  won: { title: string; text: string }
  /** The last word, and what the player says to it. */
  last: { line: string; button: string }
  lost(ending: Extract<Ending, { won: false }>): { title: string; text: string }
}

export const STAGINGS: Readonly<Record<string, Staging>> = { 'last-lift': LAST_LIFT, 'shift-change': SHIFT_CHANGE, 'dry-lock': DRY_LOCK }
export function stagingOf(id: string): Staging { const s = STAGINGS[id]; if (!s) throw new Error(`${id} has no staging`); return s }
