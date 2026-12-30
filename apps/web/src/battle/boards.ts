// Which board a story's fight is fought on (docs/operations.md, "The first release's boards"). It's the fight's, so it loads with the
// fight and never with the day.
import { boardFor } from '@cyber/rules/battle'
import type { Library } from '@luismlorenzana/uma-engine'
import { chapterOf } from '../chapters'

/** The boards a chapter's fight is fought on, in order: one, or a pair's two linked ones. A fight that isn't a chapter's is its own
 * board. A Lieutenant's own is her people's way, when the pack's said who she is. */
export function boardsOf(id: string, foes: readonly string[] = []): readonly string[] {
  const board = boardFor(id, foes)
  return !board ? [id] : typeof board === 'string' ? [board] : board
}
export const encounterOf = (id: string, foes?: readonly string[]): string => boardsOf(id, foes)[0]!
/** Whether it's a chapter's fight, and so has named foes the pack can send: a party's, a pair's, a home's, or the game's own
 * (`story/finale-1`). */
export const chapterIn = (id: string): string | undefined => /^((?:party|pair|home)\/[^/]+\/[a-z0-9-]+|story\/[a-z0-9-]+)\/(?:road|objective)$/.exec(id)?.[1]
/** The named foes a chapter sends, by slot, from the pack (docs/foes.md, "Who's on the board"). None for any other fight. */
export async function foesIn(library: Pick<Library, 'find'>, id: string): Promise<readonly string[]> {
  const chapter = chapterIn(id)
  return (chapter && (await chapterOf(library as Library, chapter))?.foes) || []
}
