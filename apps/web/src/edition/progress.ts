import type { BattleAction, BattleInput } from '@cyber/battle'
import { editionChapterScenes, editionInstalledHabitats, editionReady, editionRoster, parseEditionEngineering, parseEditionHousing, reconcileEditionHousing,
  type Chapter, type EditionCatalog, type EditionChapterPlan, type EditionEngineering, type EditionHousing } from '@cyber/domain'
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
  resident?: string
  housing: EditionHousing
  engineering: EditionEngineering
  boardingReleases: Record<string, string>
  completed: string[]
  flags: string[]
  runs: Record<string, EditionRun>
}

export const freshEdition = (): EditionProgress => ({
  version: 1, party: 1, completed: [], flags: [], runs: {}, housing: parseEditionHousing(null),
  engineering: parseEditionEngineering(null), boardingReleases: {},
})
export const editionSaveKey = ({ catalog, release }: LoadedEdition) =>
  `cyber.edition.v1.${catalog.partyRevision}.${catalog.canonRevision}.${release.frame ? 'frame' : 'authored'}`

export function readEditionProgress(key: string): EditionProgress {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null') as EditionProgress | null
    if (value?.version !== 1 || !Number.isInteger(value.party) || value.party < 1 || value.party > 50 ||
      !Array.isArray(value.completed) || !Array.isArray(value.flags) || !value.runs || typeof value.runs !== 'object') return freshEdition()
    const housing = parseEditionHousing(value.housing)
    return { ...value, housing, engineering: parseEditionEngineering(value.engineering, housing.installed),
      boardingReleases: value.boardingReleases ?? {} }
  } catch { return freshEdition() }
}

export function reconcileEditionProgress(progress: EditionProgress, catalog: EditionCatalog): EditionProgress {
  const installed = editionInstalledHabitats(progress.engineering)
  const current = progress.housing
  const same = current.installed.length === installed.length && current.installed.every((room, i) => room === installed[i])
  const housing = reconcileEditionHousing(same ? current : { ...current, installed }, editionRoster(catalog, progress.completed, progress.flags))
  return housing === progress.housing ? progress : { ...progress, housing }
}

export function editionChapterAvailable(loaded: LoadedEdition, progress: EditionProgress, plan: EditionChapterPlan) {
  return !!(loaded.story.chapters[plan.id] || progress.runs[plan.id] || progress.boardingReleases[plan.id])
}

export function beginEditionChapter(loaded: LoadedEdition, progress: EditionProgress, plan: EditionChapterPlan): EditionRun | undefined {
  if (!editionChapterAvailable(loaded, progress, plan) || (plan.act !== 'prologue' && plan.act !== 'I') ||
      !editionReady(plan, loaded.catalog, progress.completed, progress.flags)) return undefined
  const prior = progress.runs[plan.id]
  if (prior) return prior
  return { release: progress.boardingReleases[plan.id] ?? loaded.release.release,
    chapter: plan.id, index: 0, flags: {}, victories: [] }
}

export function advanceEditionChapter(progress: EditionProgress, run: EditionRun, chapter: Chapter, plan: EditionChapterPlan): EditionProgress {
  const completed = progress.completed.includes(chapter.id)
  const repairing = plan.kind === 'aboard' && plan.flags.some(flag => !progress.flags.includes(flag))
  if (progress.runs[chapter.id]?.index !== run.index || (completed && !repairing) || run.battle) return progress
  const scenes = editionChapterScenes(chapter)
  if (run.index + 1 < scenes.length) return { ...progress, runs: { ...progress.runs, [chapter.id]: { ...run, index: run.index + 1 } } }
  if (plan.flags.some(flag => !run.flags[flag]) || chapter.missions.some(mission => !run.victories.includes(mission.id))) return progress
  const flags = new Set(progress.flags)
  for (const [flag, set] of Object.entries(run.flags)) {
    if (set) flags.add(flag)
    else flags.delete(flag)
  }
  const { [chapter.id]: _, ...runs } = progress.runs
  const boardingReleases = plan.kind === 'aboard' ? { ...progress.boardingReleases, [chapter.id]: run.release } : progress.boardingReleases
  return { ...progress, runs, completed: completed ? progress.completed : [...progress.completed, chapter.id], flags: [...flags], boardingReleases }
}
