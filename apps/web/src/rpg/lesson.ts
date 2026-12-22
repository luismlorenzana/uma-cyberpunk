// How the first fight teaches (§5): it shows, it never stops you, and it says each thing once. A line on the radio the
// first time something matters; a brighter tile after a turn that could have gone much better; and, once it's lost, the
// turn that mattered.
import { advice, outlook, replay, strikes, unitOf, wayOut, worthOf, type Fight, type Forecast, type Played, type State, type Tile, type Turn } from '@cyber/rpg'
import type { Moment } from './words'

/** A turn this far short of the best one is worth a hint next time. */
const POOR = 8

export function wasPoor(before: State, turn: Turn): boolean {
  return advice(before).worth - worthOf(before, turn) > POOR
}
export interface Help { /** Where she'd stand on the shortest way to winning from here. */ tile: Tile | null; /** It can't be won from here any more. */ late: boolean }
/** What the game owes the player as their turn starts: nothing while things go well, a tile once the obvious way has
 * stopped winning or the last turn was poor, and the truth when it's too late. */
export function helpFor(s: State, poor: boolean): Help | null {
  if (!poor && outlook(s).won) return null
  const way = wayOut(s)
  return { tile: way.won ? way.turn.to : null, late: !way.won }
}

/** What there is to say about a strike she's only looking at. */
export function onLook(target: string, cast: Forecast): Moment[] {
  return [...(target === 'soldier' ? ['first-look' as const] : []), ...(cast.parts.some((p) => p.dull) ? ['wrong-side' as const] : []), ...(cast.joins.includes('hand') ? ['joins' as const] : [])]
}
/** What there is to say about turns that have just been played. */
export function onPlayed(played: readonly Played[]): Moment[] {
  const out: Moment[] = [], after = played.at(-1)!.state
  if (after.over) return out
  const mine = played[0]!, cues = mine.cues
  if (cues.some((c) => c.kind === 'attack' && c.by === 'counter')) out.push('answered')
  if (cues.some((c) => c.kind === 'hit' && c.target === 'machine' && c.part === 'right' && c.now > 0 && c.amount > 6)) out.push('both')
  if (!mine.turn.strike && mine.turn.unit === 'her') out.push('held')
  // Her back is there for the taking this turn.
  if (after.acting === 'hand' && !unitOf(after, 'soldier').kneels && strikes(after, 'hand', 'soldier').some((o) => o.from === 'back')) out.unshift('turned')
  return out
}
/** The last of the player's turns it could still be won from: the one the rewind offers first. */
export function turnThatMattered(f: Fight): number {
  for (let i = f.turns.length - 1; i > 0; i -= 1) {
    const s = replay(f.mission, f.seed, f.turns.slice(0, i)).state
    if (outlook(s).won || wayOut(s).won) return i
  }
  return 0
}
