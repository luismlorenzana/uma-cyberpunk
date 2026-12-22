// What the RPG adds to /next: one file, read by uma-engine's shell when it's in this game (contracts, "How your track plugs
// in"). The shapes are copied from uma-engine 0.2.0 until the package is here; then the import replaces them.
import type { Report } from '@cyber/rpg'
import type { ComponentType } from 'react'

interface StoryBattleProps { encounter: string; heroine?: string; onDone: (report: Report) => void }
interface Extension {
  id: string
  screens?: { path: string; title: string; load: () => Promise<{ default: ComponentType }>; menu?: boolean; ownFrame?: true }[]
  battle?: { load: () => Promise<{ default: ComponentType<StoryBattleProps> }> }
}

export default {
  id: 'rpg',
  /** Draws its own frame: the board turns itself on an upright phone. */
  screens: [{ path: 'rpg', title: 'The last lift', load: () => import('./Slice'), ownFrame: true }],
  battle: { load: () => import('./StoryBattle') },
} satisfies Extension
