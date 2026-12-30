// Which board each fight in the first release's chapters is fought on (docs/operations.md, "The first release's boards"). A
// chapter's fight is `<chapter>/road` or `<chapter>/objective`, and every party plays the golden campaign's chapters, so it's
// the same board for every party. Two of them are a pair's two linked boards.
import { slotOf, type Way } from '../foes'
import { heraldBoard } from './heralds'

/** One board, or two linked ones: the first five's, then the second five's. */
export type Board = string | readonly [first: string, second: string]
export const CHAPTER_FIGHTS: Readonly<Record<string, { road: Board; objective: Board }>> = {
  strike: { road: 'the-sweep', objective: 'dry-lock' },
  freed: { road: 'the-roofs', objective: 'the-cage-car' },
  lieutenant: { road: 'the-relay', objective: 'the-challenge' },
  crossing: { road: 'the-sweep-3', objective: ['the-gate', 'the-far-side'] },
  expedition: { road: 'the-relay-3', objective: ['the-approach', 'the-conductor'] },
}
/** The first release's two lead fights (docs/foes.md). Every other people's Lieutenant has `lieutenant-<people>`. */
const LEAD_FIGHTS: Readonly<Partial<Record<Way, string>>> = { duel: 'the-challenge', seal: 'the-last-way' }
/** A Lieutenant's own board: her people's way (docs/foes.md, "A board for every way"). */
export function lieutenantBoard(slot: string): string | undefined {
  const her = slotOf(slot)
  return her?.rank === 'lieutenant' && her.way ? LEAD_FIGHTS[her.way] ?? `lieutenant-${her.people.replace('.', '-')}` : undefined
}

/** A home's chapters (docs/foes.md, "Where they're fought"): its capital's Herald in the second act, and its outer Queen at its node in
 * the fourth. The roads to them are Act I's boards and the third act's. */
const HOMES: Readonly<Record<string, (system: string) => { road: string; objective: string }>> = {
  capital: (system) => ({ road: 'the-roofs', objective: `capital-${system}` }),
  node: (system) => ({ road: 'the-sweep-3', objective: `queen-${system}-outer` }),
}
const SYSTEMS: readonly string[] = ['arclight', 'nacre', 'cindervale', 'far-meridian', 'virelai']
/** The game's own two last chapters (Act IV), `story/finale-1` and `story/finale-2` (docs/foes.md, "Where they're fought"): the Concord,
 * where the inner Queens sit, and the Hush, where the outer Queens' bodies sleep. Each road is the third act's, as a node's is. The story
 * sends its Queens by slot; each finale takes the first of hers it's about, and the first system's when it sends none. */
const FINALES: Readonly<Record<string, { road: string; side: 'inner' | 'outer'; board: (system: string) => string }>> = {
  'finale-1': { road: 'the-relay-3', side: 'inner', board: (system) => `queen-${system}-inner` },
  'finale-2': { road: 'the-sweep-3', side: 'outer', board: (system) => `hush-${system}` },
}

/** The board for a chapter's fight, by its address (`party/3/freed/road`) and the named foes its chapter sends, by slot: a Lieutenant's
 * own is her people's way. */
export function boardFor(address: string, foes: readonly string[] = []): Board | undefined {
  const [, system, kind, part] = /^home\/([a-z-]+)\/(capital|node)\/(road|objective)$/.exec(address) ?? []
  if (system && kind) return SYSTEMS.includes(system) ? HOMES[kind]!(system)[part as 'road' | 'objective'] : undefined
  const [, last, fought] = /^story\/(finale-[12])\/(road|objective)$/.exec(address) ?? [], finale = last ? FINALES[last] : undefined
  if (finale) {
    if (fought === 'road') return finale.road
    const her = foes.map((f) => slotOf(f)).find((s) => s?.rank === 'queen' && s.people.endsWith(`.${finale.side}`))?.people.split('.')[0]
    return finale.board(her && SYSTEMS.includes(her) ? her : SYSTEMS[0]!)
  }
  const [, chapter, fight] = /^(?:party|pair)\/\d+\/([a-z]+)\/(road|objective)$/.exec(address) ?? []
  const boards = chapter ? CHAPTER_FIGHTS[chapter] : undefined
  if (!boards) return undefined
  const lead = chapter === 'lieutenant' && fight === 'objective' ? foes.map(lieutenantBoard).find(Boolean) : undefined
  // A pair's Herald is fought on her own stage, after the approach.
  const herald = chapter === 'expedition' && fight === 'objective' ? foes.map(heraldBoard).find(Boolean) : undefined
  return lead ?? (herald ? [(boards.objective as readonly [string, string])[0], herald] : boards[fight as 'road' | 'objective'])
}

/** The Operation a chapter's fight is part of, by its chapter's address, or nothing (docs/rpg/definition.md §3, "Three kinds of
 * mission"): every chapter from the second act on, a capital's, a node's, the crossing's, the expedition's and the two finales. Its road, the sortie
 * over its objective and its objective's board or boards are one Operation, and what breaks inside it carries. The first act's
 * chapters are Standard missions, and nothing carries out of them. */
export function operationOf(address: string): string | undefined {
  return /^(home\/[a-z-]+\/(?:capital|node)|pair\/\d+\/(?:crossing|expedition)|story\/finale-[12])\/(?:road|objective)$/.exec(address)?.[1]
}
