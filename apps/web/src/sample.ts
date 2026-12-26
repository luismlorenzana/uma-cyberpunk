// The invented game: what plays until a pack is released, on a live site as well. It's the engine's own invented scene, and the first
// fight in it, so somebody with no story yet goes from the title to a fight they could lose. Every name and line is made up, here or in
// the engine. Nothing in it comes from the canon or a book.
import { buildPack, memoryFiles, type Piece, type Step } from '@luismlorenzana/uma-engine'
import { samplePieces } from '@luismlorenzana/uma-engine/sample'
import { GAME } from './settings'

/** Between the clamp and her name: the lift stops, and she needs you again. The fight ends on her asking who you are. */
const FIGHT: readonly Step[] = [
  { narrate: 'The freight lift takes the last of them up. Halfway, it stops. Across the deck, a loading machine with a cannon for an arm turns round to look at it.' },
  { say: 'her', line: 'That’s not a loader.', mood: 'worried' },
  { narrate: 'There are two rigs in the cargo she came in with. She’s already in the first. The crane hand climbs into the second, and nobody asks her if she knows how.' },
  { say: 'her', line: 'I can see her, and I can see the gun. I can’t see both. You’ve got the cameras, {title}. Talk to me.', mood: 'determined' },
  { battle: 'opening' },
]

export function pieces(): Piece[] {
  return samplePieces(GAME).map((piece) => {
    if (!piece.id.endsWith('/met') || piece.kind !== 'scene') return piece
    const scene = (piece as Piece<'scene'>).data, at = scene.steps.findIndex((step) => 'move' in step && step.to === 'away')
    // Once the dockmaster has gone. A scene that's changed plays without a fight before it plays a broken one, and the test says so.
    return at < 0 ? piece : { ...piece, data: { ...scene, steps: [...scene.steps.slice(0, at + 1), ...FIGHT, ...scene.steps.slice(at + 1)] } } as Piece
  })
}

export async function sample() {
  const { ref, files } = await buildPack({ game: GAME, source: 'stand-in', release: 'sample-fight-1', pieces: pieces() })
  return { ref, read: memoryFiles(files) }
}
