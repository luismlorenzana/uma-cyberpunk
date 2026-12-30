// What the fight adds to the shell. Everything in it loads on demand: the rules as the game opens, and the board when a fight's near.
import type { Extension } from '@luismlorenzana/uma-engine/react'

export default {
  id: 'rpg',
  module: () => import('@cyber/rules/battle').then((m) => m.rpg),
  // The story's word for a fight, and ours. Her Errand ends in the last lift (docs/rpg/definition.md §5).
  battle: { load: () => import('./StoryBattle'), fights: { opening: 'last-lift' } },
  // For whoever's building the game. It isn't in the menu, and sends a player back to the day.
  screens: [{ path: 'rpg', title: 'Every fight', menu: false, load: () => import('./Fights') }, { path: 'sortie', title: 'The bridge', menu: false, load: () => import('./Sortie') }, { path: 'contracts', title: 'Contracts', menu: false, load: () => import('./Contracts') }],
} satisfies Extension
