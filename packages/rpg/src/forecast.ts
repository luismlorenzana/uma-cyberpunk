// What a turn will do, read off the turn itself (RG3). Nothing here works a number out: it plays the turn on a copy and
// says what happened.
import { fromSide, unitOf } from './board'
import { take } from './turn'
import type { From, HitBy, Part, State, Tile, Turn } from './types'

export interface PartChange { part: Part; was: number; now: number; dull: boolean }
export interface Forecast {
  target: string
  from: From
  where: Tile
  /** The target's parts that change, as they'd end up. */
  parts: PartChange[]
  breaks: Part[]
  kneels: boolean
  /** What each hit adds, in order. */
  by: { unit: string; by: HitBy; part: Part; amount: number }[]
  joins: string[]
  /** What it costs her if the target answers. */
  answer: { parts: PartChange[]; breaks: Part[]; kneels: boolean } | null
  /** A big attack that never comes. */
  cancels: string | null
  wins: boolean
}

export function forecast(s: State, turn: Turn & { strike: NonNullable<Turn['strike']> }): Forecast {
  const { state, cues } = take(s, turn), target = turn.strike.target
  const changes = (id: string): PartChange[] => {
    const seen = new Map<Part, PartChange>()
    for (const c of cues) if (c.kind === 'hit' && c.target === id) { const p = seen.get(c.part); seen.set(c.part, { part: c.part, was: p?.was ?? c.was, now: c.now, dull: c.dull && (p?.dull ?? true) }) }
    return [...seen.values()]
  }
  const broken = (id: string) => cues.flatMap((c) => (c.kind === 'break' && c.target === id ? [c.part] : []))
  const answered = cues.some((c) => c.kind === 'attack' && c.by === 'counter')
  const cancel = cues.find((c) => c.kind === 'cancel')
  return {
    target, where: turn.to, from: fromSide(unitOf(s, target), turn.to),
    parts: changes(target), breaks: broken(target), kneels: unitOf(state, target).kneels,
    by: cues.flatMap((c) => (c.kind === 'hit' && c.by !== 'counter' ? [{ unit: c.unit, by: c.by, part: c.part, amount: c.amount }] : [])),
    joins: cues.flatMap((c) => (c.kind === 'attack' && c.by === 'join' ? [c.unit] : [])),
    answer: answered ? { parts: changes(turn.unit), breaks: broken(turn.unit), kneels: unitOf(state, turn.unit).kneels } : null,
    cancels: cancel?.kind === 'cancel' ? cancel.count : null,
    wins: !!state.over?.won,
  }
}
