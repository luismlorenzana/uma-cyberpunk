// Which board each fight in the first release's chapters is fought on (docs/operations.md, "The first release's boards"). A
// chapter's fight is `<chapter>/road` or `<chapter>/objective`, and every party plays the golden campaign's chapters, so it's
// the same board for every party. Two of them are a pair's two linked boards.
import type { Way } from '../foes'

/** One board, or two linked ones: the first five's, then the second five's. */
export type Board = string | readonly [first: string, second: string]
export const CHAPTER_FIGHTS: Readonly<Record<string, { road: Board; objective: Board }>> = {
  strike: { road: 'the-sweep', objective: 'dry-lock' },
  freed: { road: 'the-roofs', objective: 'the-cage-car' },
  lieutenant: { road: 'the-relay', objective: 'the-challenge' },
  crossing: { road: 'the-sweep-3', objective: ['the-gate', 'the-far-side'] },
  expedition: { road: 'the-relay-3', objective: ['the-approach', 'the-conductor'] },
}
/** The lead fight built for each people's way so far (docs/foes.md). Another way fights on the nearer of these until its board's
 * made: a way that shuts things on the last way's, and every other on the challenge's. */
const LEAD_FIGHTS: Readonly<Partial<Record<Way, string>>> = { duel: 'the-challenge', seal: 'the-last-way' }
const SHUTS: readonly Way[] = ['seal', 'freeze']

/** A home's chapters (docs/foes.md, "Where they're fought"): its capital's Herald in the second act, and its outer Queen at its node in
 * the fourth. The roads to them are Act I's boards and the third act's. */
const HOMES: Readonly<Record<string, (system: string) => { road: string; objective: string }>> = {
  capital: (system) => ({ road: 'the-roofs', objective: `capital-${system}` }),
  node: (system) => ({ road: 'the-sweep-3', objective: `queen-${system}-outer` }),
}
const SYSTEMS: readonly string[] = ['arclight', 'nacre', 'cindervale', 'far-meridian', 'virelai']

/** The board for a chapter's fight, by its address (`party/3/freed/road`), and for a Lieutenant's own, her people's way. */
export function boardFor(address: string, way?: Way): Board | undefined {
  const [, system, kind, part] = /^home\/([a-z-]+)\/(capital|node)\/(road|objective)$/.exec(address) ?? []
  if (system && kind) return SYSTEMS.includes(system) ? HOMES[kind]!(system)[part as 'road' | 'objective'] : undefined
  const [, chapter, fight] = /^(?:party|pair)\/\d+\/([a-z]+)\/(road|objective)$/.exec(address) ?? []
  const boards = chapter ? CHAPTER_FIGHTS[chapter] : undefined
  if (!boards) return undefined
  if (chapter === 'lieutenant' && fight === 'objective' && way) return LEAD_FIGHTS[way] ?? (SHUTS.includes(way) ? 'the-last-way' : 'the-challenge')
  return boards[fight as 'road' | 'objective']
}
