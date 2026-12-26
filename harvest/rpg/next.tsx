// What the fight adds to the shell: one file, read by the wiring's `settings.ts`. The shapes are copied from uma-engine; its
// own `Extension` replaces them once the package is here.
import type { Report } from '@cyber/rules-battle'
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
  screens: [{ path: 'rpg', title: 'Missions', load: () => import('./Slice'), ownFrame: true }],
  battle: { load: () => import('./StoryBattle') },
} satisfies Extension
