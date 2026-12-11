import type { BattleAction, BattleInput } from '@cyber/battle'
import { editionChapterScenes, editionReady, type Chapter, type EditionChapterPlan } from '@cyber/domain'
import type { LoadedEdition } from './load'

export interface EditionBattleRun {
  mission: string
  input: BattleInput
  actions: BattleAction[]
  started?: boolean
  result?: 'squad' | 'enemy'
}

export interface EditionRun {
  release: string
  chapter: string
  index: number
  flags: Record<string, boolean>
  victories: string[]
  battle?: EditionBattleRun
}

export interface EditionProgress {
  version: 1
  party: number
  member?: string
  completed: string[]
  flags: string[]
  runs: Record<string, EditionRun>
}

export const freshEdition = (): EditionProgress => ({ version: 1, party: 1, completed: [], flags: [], runs: {} })
export const editionSaveKey = ({ catalog, release }: LoadedEdition) =>
  `cyber.edition.v1.${catalog.partyRevision}.${catalog.canonRevision}.${release.frame ? 'frame' : 'authored'}`

export function readEditionProgress(key: string): EditionProgress {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null') as EditionProgress | null
    return value?.version === 1 && Number.isInteger(value.party) && value.party >= 1 && value.party <= 50 &&
      Array.isArray(value.completed) && Array.isArray(value.flags) && value.runs && typeof value.runs === 'object'
      ? value : freshEdition()
  } catch { return freshEdition() }
}

export function beginEditionChapter(loaded: LoadedEdition, progress: EditionProgress, plan: EditionChapterPlan): EditionRun | undefined {
  if (!loaded.story.chapters[plan.id] || (plan.act !== 'prologue' && plan.act !== 'I') ||
      !editionReady(plan, loaded.catalog, progress.completed, progress.flags)) return undefined
  return progress.runs[plan.id] ?? { release: loaded.release.release, chapter: plan.id, index: 0, flags: {}, victories: [] }
}

export function advanceEditionChapter(progress: EditionProgress, run: EditionRun, chapter: Chapter, plan: EditionChapterPlan): EditionProgress {
  if (progress.runs[chapter.id]?.index !== run.index || progress.completed.includes(chapter.id) || run.battle) return progress
  const scenes = editionChapterScenes(chapter)
  if (run.index + 1 < scenes.length) return { ...progress, runs: { ...progress.runs, [chapter.id]: { ...run, index: run.index + 1 } } }
  if (plan.flags.some(flag => !run.flags[flag]) || chapter.missions.some(mission => !run.victories.includes(mission.id))) return progress
  const flags = new Set(progress.flags)
  for (const [flag, set] of Object.entries(run.flags)) {
    if (set) flags.add(flag)
    else flags.delete(flag)
  }
  const { [chapter.id]: _, ...runs } = progress.runs
  return { ...progress, runs, completed: [...progress.completed, chapter.id], flags: [...flags] }
}
