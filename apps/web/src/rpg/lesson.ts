// How the first fight teaches (§5): it shows, it never stops you, and it says each thing once. A line on the radio the
// first time something matters; a brighter tile after a turn that could have gone much better; and, once it's lost, the
// turn that mattered.
import { advice, replay, strikes, unitOf, worthOf, type Fight, type Forecast, type Played, type State, type Tile, type Turn } from '@cyber/rpg'
import type { Moment } from './words'

/** A turn this far short of the best one is worth a hint next time. */
const POOR = 8

export function wasPoor(before: State, turn: Turn): boolean {
  return advice(before).worth - worthOf(before, turn) > POOR
}
/** The tile a hint lights, when there's a strike worth walking to. */
export const hintTile = (s: State): Tile | null => { const best = advice(s).turn; return best.strike ? best.to : null }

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
/** Which of the player's turns cost the most, for the rewind to offer first. */
export function turnThatMattered(f: Fight): number {
  let worst = { i: 0, cost: -1 }
  for (let i = 0; i < f.turns.length; i += 1) {
    const s = replay(f.mission, f.seed, f.turns.slice(0, i)).state, cost = advice(s).worth - worthOf(s, f.turns[i]!)
    // A win that was there for the taking always matters most; otherwise the first big slip does.
    if (cost > worst.cost + 0.5) worst = { i, cost: Math.min(cost, 60) }
  }
  return worst.i
}
