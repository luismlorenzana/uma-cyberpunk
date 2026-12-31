// What a store's worth between you (docs/ship.md, "The ship's stores"): her line about the ship at her post in the Workshop, on a day the
// parts mend the wear, and her line about the run the day she brings a cutter home. The pack's, once it carries them; the game's own words
// until then.
import type { Library, Scene } from '@luismlorenzana/uma-engine'
import type { LifeState } from '@luismlorenzana/uma-life'
import type { Economy } from './economy'
import type { Ship } from './ship'
import { working } from './watch'

export type ShipLine = 'hand' | 'run'
/** The pack's pieces: `heroine/<id>/ship/hand` and `heroine/<id>/ship/run`. */
export const shipPiece = (kind: ShipLine, id: string) => `heroine/${id}/ship/${kind}`
/** The game's own words, until the pack has hers. */
export const SHIP_SAYS: Readonly<Record<ShipLine, string>> = {
  hand: 'She talks you through what the parts are going on tonight, and where the ship needs them most.',
  run: 'She tells you how the run went, and what the cutter brought back.',
}
/** The parts mend the wear at this day's end. */
export const mendsTonight = (stores: Economy | undefined) => (stores?.worn ?? 0) > 0 && (stores?.have.parts ?? 0) > 0
/** Which line a visit to her gives today, if any: the Workshop's hand at her post, or the pilot home from her run. */
export function lineFor(id: string, life: LifeState, ship: Ship | undefined, stores: Economy | undefined): ShipLine | undefined {
  const post = ship?.posts?.workshop
  if (post?.id === id && working(post, life.day) && life.part === 'first' && mendsTonight(stores)) return 'hand'
  if (stores?.home?.day === life.day && stores.home.who.includes(id)) return 'run'
}
/** Her line, from the pack, or the game's words. */
export async function shipLine(library: Library, kind: ShipLine, id: string): Promise<string> {
  const scene = (await library.find(shipPiece(kind, id), 'scene').catch(() => undefined))?.data as Scene | undefined
  for (const step of scene?.steps ?? []) { if ('narrate' in step) return step.narrate; if ('line' in step) return step.line }
  return SHIP_SAYS[kind]
}
