// What's said on the channel in a fight (docs/rpg/definition.md §5 and §15): one short line at a time, eight words at most. Her words are
// hers: they come from the pack, by the names below, and she says nothing the pack doesn't have. Only the invented fight, with no
// pack behind it, uses the lines written with each mission.
import { setupOf, sideOf, type Cue, type Mission, type Played } from '@cyber/rules/battle'
import type { Library } from '@luismlorenzana/uma-engine'
import type { Line, Staging } from './staging'

/** Every line of hers a fight may ask for: `heroine/<her>/battle/<name>`. A name with a number has a few, and she takes them in turn. */
const FIRST = ['first-1', 'first-2', 'first-3', 'first-4', 'first-5', 'first-6', 'first-start', 'first-wrong-side', 'first-answered', 'late', 'sign'] as const
const ONCE = ['break', 'kneel', 'cover', 'win'] as const
const MANY = { hit: 3, 'part-lost': 2, out: 2, together: 2 } as const
export type Call = (typeof ONCE)[number] | keyof typeof MANY
const NAMES: readonly string[] = [...FIRST, ...ONCE, ...Object.entries(MANY).flatMap(([name, n]) => Array.from({ length: n }, (_, i) => `${name}/${i + 1}`))]

/** What somebody has to say, by its name. */
export type Voice = (seat: string, name: string) => string | undefined
export const NO_VOICE: Voice = () => undefined

/** Reads everybody's lines before the fight opens, so nothing's fetched in the middle of one. `words` fills in the names. */
export async function voiceOf(library: Pick<Library, 'find'>, who: Readonly<Record<string, string>>, words: (line: string, her: string) => string): Promise<Voice> {
  const lines = new Map<string, string>()
  await Promise.all(Object.entries(who).flatMap(([seat, her]) => NAMES.map(async (name) => {
    const piece = await library.find(`heroine/${her}/battle/${name}`, 'line').catch(() => undefined)
    if (piece) lines.set(`${seat}|${name}`, words(piece.data.line, her))
  })))
  return (seat, name) => lines.get(`${seat}|${name}`)
}
/** What there is to say about what's just happened, the most telling first. */
export function callsFor(m: Mission, played: readonly Played[], heroines: ReadonlySet<string>): { who: string; call: Call }[] {
  const out: { who: string; call: Call; rank: number }[] = [], add = (who: string, call: Call, rank: number) => { if (heroines.has(who)) out.push({ who, call, rank }) }
  for (const { before, cues } of played) {
    const by = (i: number) => cues.slice(0, i).reverse().find((c): c is Extract<Cue, { kind: 'hit' }> => c.kind === 'hit')?.unit
    cues.forEach((c, i) => {
      if (c.kind === 'kneel') { if (sideOf(before, c.unit) === 'crew') add(c.unit, 'out', 0); else add(by(i) ?? '', 'kneel', 4) }
      else if (c.kind === 'break' && c.part !== 'core') { if (sideOf(before, c.target) === 'crew') add(c.target, 'part-lost', 1); else add(by(i) ?? '', 'break', 5) }
      else if (c.kind === 'cover') add(c.unit, 'cover', 2)
      else if (c.kind === 'resonance' || c.kind === 'pair') add(c.unit, 'together', 3)
      else if (c.kind === 'hit' && c.by === 'strike' && !c.dull && c.amount >= setupOf(m, c.target).hp[c.part] / 3) add(c.unit, 'hit', 6)
    })
  }
  return out.sort((a, b) => a.rank - b.rank).map(({ who, call }) => ({ who, call }))
}

/** Everything said in one fight. Each of a mission's own lines once, then her calls: never two in a row for a plain hit. */
export class Channel {
  private readonly said = new Set<string>()
  private readonly turn = new Map<string, number>()
  private hits = 0
  /** `plain` is a fight nobody's taught in any more: her calls and nothing else. `invented` lets a mission's own lines be heard. */
  constructor(private readonly staging: Staging, private readonly voice: Voice, private readonly how: { invented?: boolean; plain?: boolean } = {}) {}

  /** The first of these that hasn't been said and that somebody has words for. */
  say(all: readonly (string | { line: string; who: string })[]): Line | null {
    if (this.how.plain) return null
    for (const x of all) {
      const name = typeof x === 'string' ? x : x.line
      if (this.said.has(name)) continue
      const own = this.staging.lines[name]!, piece = this.staging.pieces?.[name], says = piece && this.voice('her', piece)
      if (says) { this.said.add(name); return { who: 'her', says } }
      if (this.how.invented) { this.said.add(name); return { who: typeof x === 'string' ? own.who : x.who, says: own.says } }
    }
    return null
  }
  /** A call about what's just happened, if there's one worth making. */
  call(m: Mission, played: readonly Played[], heroines: ReadonlySet<string>): Line | null {
    for (const { who, call } of callsFor(m, played, heroines)) {
      if (call === 'hit' && (this.hits += 1) % 3 !== 1) continue
      const says = this.next(who, call)
      if (says) return { who, says }
    }
    return null
  }
  /** Her next line of that kind. One of a kind is said once. */
  next(who: string, call: Call): string | undefined {
    if (!(call in MANY)) { const key = `${who}|${call}`; if (this.said.has(key)) return undefined; const says = this.voice(who, call); if (says) this.said.add(key); return says }
    const key = `${who}|${call}`, n = this.turn.get(key) ?? 0, most = MANY[call as keyof typeof MANY]
    for (let i = 0; i < most; i += 1) { const says = this.voice(who, `${call}/${((n + i) % most) + 1}`); if (says) { this.turn.set(key, n + i + 1); return says } }
    return undefined
  }
  /** The last word, once it's won. */
  last(): Line | null { return this.say([this.staging.last.line]) ?? (() => { const says = this.voice('her', 'win'); return says ? { who: 'her', says } : null })() }
}
