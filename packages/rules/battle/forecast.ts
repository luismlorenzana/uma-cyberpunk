// What a turn will do, read off the turn itself (RG3). Nothing here works a number out: it plays the turn on a copy and
// says what happened.
import { aimedAt, at, same, unitOf } from './board'
import { sideOn } from './skills'
import type { GroundKind } from './ground'
import { liveTiles } from './terrain'
import { take } from './turn'
import type { Charged, From, HitBy, Part, State, Tile, Turn } from './types'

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
  /** Who steps in front, and takes it for her. Then nothing of the target's changes. */
  covers: { unit: string; parts: PartChange[]; breaks: Part[]; kneels: boolean } | null
  /** The charged move this spends, and whoever a hose catches beside her. */
  charged: Charged | null
  also: { unit: string; parts: PartChange[]; breaks: Part[]; kneels: boolean } | null
  /** Everybody else the same strike hits, for something that takes in more than two. Yours are in it as well. */
  others: { unit: string; parts: PartChange[]; breaks: Part[]; kneels: boolean }[]
  /** Where a shove leaves her, and what stopped her. */
  pushes: { tiles: number; fell: number; into: string | null } | null
  /** A big attack that was going to hit what you're keeping, and now wouldn't. */
  spares: string | null
  /** A big attack that never comes. */
  cancels: string | null
  /** The first blow at her lands on nothing, and this is where she'd really be. */
  decoy: Tile | null
  /** What her strike has to go through: a crate, a drum, or `smoke`. */
  behind: string | null
  wins: boolean
}

/** Whether that big attack would land on what the mission's about keeping. */
function aims(s: State, count: string): boolean {
  const { goal } = s.mission
  return goal.kind === 'hold' && aimedAt(s, count).some((t) => same(t, at(unitOf(s, goal.unit))))
}
/** Everyone a turn would hurt, and by how much: for the turns that aren't a strike at somebody. */
export function harmed(s: State, turn: Turn): { unit: string; amount: number; kneels: boolean }[] {
  const { state, cues } = take(s, turn), sum = new Map<string, number>()
  for (const c of cues) if (c.kind === 'hit') sum.set(c.target, (sum.get(c.target) ?? 0) + c.amount)
  return [...sum].map(([unit, amount]) => ({ unit, amount, kneels: unitOf(state, unit).kneels }))
}

/** The whole chain a turn sets off on the ground, to paint before anything's lit: what each tile would hold, every tile that
 * would be live, and whoever it hurts. */
export function painted(s: State, turn: Turn): { tiles: { at: Tile; kind: GroundKind | null }[]; live: string[]; hurts: ReturnType<typeof harmed> } {
  const { state, cues } = take(s, turn), tiles = new Map<string, { at: Tile; kind: GroundKind | null }>()
  for (const c of cues) if (c.kind === 'ground') for (const t of c.tiles) tiles.set(t.at.join(), t)
  return { tiles: [...tiles.values()], live: [...liveTiles(state)], hurts: harmed(s, turn) }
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
  const cancel = cues.find((c) => c.kind === 'cancel'), cover = cues.find((c) => c.kind === 'cover'), charged = cues.find((c) => c.kind === 'charged')
  const rest = [...new Set(cover ? [] : cues.flatMap((c) => (c.kind === 'attack' && c.by === 'strike' && c.target !== target ? [c.target] : [])))]
  const push = cues.find((c) => c.kind === 'push')
  const told = (id: string) => ({ unit: id, parts: changes(id), breaks: broken(id), kneels: unitOf(state, id).kneels })
  return {
    target, where: turn.to, from: sideOn(s, unitOf(s, target), turn.to),
    parts: changes(target), breaks: broken(target), kneels: unitOf(state, target).kneels,
    by: cues.flatMap((c) => (c.kind === 'hit' && c.by !== 'counter' && c.target === target ? [{ unit: c.unit, by: c.by, part: c.part, amount: c.amount }] : [])),
    joins: cues.flatMap((c) => (c.kind === 'attack' && c.by === 'join' ? [c.unit] : [])),
    answer: answered ? { parts: changes(turn.unit), breaks: broken(turn.unit), kneels: unitOf(state, turn.unit).kneels } : null,
    covers: cover?.kind === 'cover' ? told(cover.unit) : null,
    charged: charged?.kind === 'charged' ? charged.move : null,
    also: rest[0] ? told(rest[0]) : null, others: rest.map(told),
    pushes: push?.kind === 'push' ? { tiles: push.path.length - 1, fell: push.fell, into: push.into } : null,
    spares: s.counts.find((c) => aims(s, c.id) && state.counts.some((k) => k.id === c.id) && !aims(state, c.id))?.id ?? null,
    cancels: cancel?.kind === 'cancel' ? cancel.count : null,
    decoy: cues.flatMap((c) => (c.kind === 'decoy' ? [c.at] : []))[0] ?? null,
    behind: cues.flatMap((c) => (c.kind === 'attack' && c.by === 'strike' ? [c.cover ?? (c.smoke ? 'smoke' : null)] : []))[0] ?? null,
    wins: !!state.over?.won,
  }
}
