// How a fight teaches (§5): it shows, it never stops you, and it says each thing once. A brighter tile after a turn that
// could have gone much better; the truth when it's too late; and, once it's lost, the turn that mattered. What's said on the
// channel, and when, is each mission's own (./staging).
import { advice, outlook, replay, step, wayOut, worthOf, type Fight, type State, type Tile, type Turn } from '@cyber/rules/battle'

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
/** How things stood before each of the player's turns. */
export function before(f: Fight): State[] {
  let g = replay(f.mission, f.seed, [], f.kit, f.approach, f.crew, f.terms)
  return f.turns.map((t) => { const { state } = g; g = step(g, t); return state })
}
/** The last of the player's turns it could still be won from: the one the rewind offers first. `known` is what looking ahead
 * already said, by turn; only what's missing is worked out. */
export function turnThatMattered(f: Fight, known: readonly (boolean | undefined)[] = []): number {
  const states = before(f)
  for (let i = states.length - 1; i > 0; i -= 1) if (known[i] ?? (outlook(states[i]!).won || wayOut(states[i]!).won)) return i
  return 0
}
