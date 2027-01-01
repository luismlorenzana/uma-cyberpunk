// Where the crew are, for Life as well as the ship (docs/life.md, "Watches and ports"; uma-platform#513). Life's Visit, `life/visit`,
// `whoIsAt` and `datesWith` ask `placeOf`, and `placeOf` asks the keeper registered here: the ship's `location`, with the posts, today's
// swap and shore leave over Life's rotation. The keeper gets only Life's state, so it reads the ship and the story from where they are
// now: inside a command, that command's world, so a replay places everyone as the first time did; on a screen, the running game.
import { keepPlaces, type LifeState } from '@luismlorenzana/uma-life'
import type { StoryState, World } from '@luismlorenzana/uma-engine'
import { shoreLeave, type Ship } from './ship'
import { askingLife, location } from './watch'

type Read = <T>(module: string) => T | undefined
let during: Read | undefined, shown: Read | undefined

/** Runs a rule of Life's with the ship and the story read from its command's world. */
export function within<T>(world: World, run: () => T): T {
  const was = during
  during = (module) => world.read(module)
  try { return run() } finally { during = was }
}
/** What the screens show: the running game's modules, read as they are now. The day's screens pass it each time they draw. */
export const showing = (read: Read | undefined) => { shown = read }

/** The ship's keeper: where she is, as `location` has it, for the part of the day Life asks about. */
export function keeper(life: LifeState, id: string, part: LifeState['part']) {
  if (askingLife()) return undefined
  const read = during ?? shown, at = { ...life, part }
  return location(at, id, read?.<Ship>('ship'), shoreLeave(at, read?.<StoryState>('story')))
}
/** Passed once as the game starts, the way Life takes the calendar. */
export const keepWhereabouts = () => keepPlaces('cyberpunk', keeper)
