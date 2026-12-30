// Which board a story's fight is fought on (docs/operations.md, "The first release's boards"). It's the fight's, so it loads with the
// fight and never with the day.
import { boardFor, slotOf, type Way } from '@cyber/rules/battle'
import type { Library } from '@luismlorenzana/uma-engine'
import { chapterOf } from '../chapters'

/** The boards a chapter's fight is fought on, in order: one, or a pair's two linked ones. A fight that isn't a chapter's is its own
 * board. A Lieutenant's own is her people's way, when it's known. */
export function boardsOf(id: string, way?: Way): readonly string[] {
  const board = boardFor(id, way)
  return !board ? [id] : typeof board === 'string' ? [board] : board
}
export const encounterOf = (id: string, way?: Way): string => boardsOf(id, way)[0]!
/** The way of the Lieutenant a chapter names first, from the pack. */
export async function wayIn(library: Pick<Library, 'find'>, id: string): Promise<Way | undefined> {
  const [, chapter] = /^(party\/\d+\/lieutenant)\/objective$/.exec(id) ?? []
  const slot = chapter ? (await chapterOf(library as Library, chapter))?.foes?.[0] : undefined
  return (slot && slotOf(slot)?.way) || undefined
}
