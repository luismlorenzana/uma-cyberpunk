// Cyberpunk's own Morale (docs/life.md, "Morale aboard", and docs/rpg/definition.md §11): her romance bar is her spirit for the next
// sortie. Operations draw it down; crew life tops it up a little, going ashore more, and her night fills it (the canon's
// `games/cyberpunk/power.md`, "Morale", and `games/cyberpunk/index.md`, "Bonds → the fight"). Life plays the shared table unless a game
// passes its own (uma-life's `tuneLife`), and this is ours, passed once as the game starts.
import { tuneLife, type TuningOverrides } from '@luismlorenzana/uma-life'

/** Her bar's points for what you do together aboard. Everything left out is Life's shared number. */
export const MORALE = {
  bar: {
    // A word at the hatch between watches, and the mess's ordinary meals: a little, and often.
    talk: 5, eat: 10, supper: 15,
    // Standing part of her watch with her, as anywhere.
    hand: 15,
    // Ashore on a port day, twice a week: the most a day part aboard can give.
    outing: 30,
  },
} as const satisfies TuningOverrides

export const tuneMorale = () => tuneLife('cyberpunk', MORALE)
