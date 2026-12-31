// Which capitals are freed, as the rules read it from the story (docs/ship.md, "The rooms" and "Gathering"): a capital's chapter played,
// by its pieces, `home/<system>/capital`. The ship's rooms and the gathering both read it, so neither takes what the other doesn't.
import type { StoryState } from '@luismlorenzana/uma-engine'

/** The systems whose capital's chapter has been played. */
export const capitalsFreed = (story?: StoryState): Set<string> =>
  new Set((story?.played ?? []).flatMap(({ scene }) => /^home\/([^/]+)\/capital(?:\/|$)/.exec(scene)?.[1] ?? []))
