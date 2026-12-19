import { editionChapterScenes } from '@cyber/domain'
import type { LoadedEdition } from './load'
import { editionRelationshipWatch, editionSaveKey, type EditionProgress, type EditionRun } from './progress'
import type { EditionMemory } from './relationships'

type BookRef = NonNullable<EditionProgress['book']>

export function editionProfileBook(available: LoadedEdition, progress: EditionProgress) {
  return progress.book ?? available.release.continuity?.prior
}

export async function openEditionArchive(selected: LoadedEdition, load: (release: string) => Promise<LoadedEdition>,
  ref: { release: string; sha256?: string }) {
  const archive = selected.release.release === ref.release ? selected : await load(ref.release)
  if (archive.release.release !== ref.release || editionSaveKey(archive) !== editionSaveKey(selected) ||
      (ref.sha256 && archive.manifestSha256 !== ref.sha256)) throw new Error('Edition archive does not match its saved reference')
  return archive
}

export async function openEditionRun(selected: LoadedEdition, load: (id: string) => Promise<LoadedEdition>, run: EditionRun) {
  const release = await openEditionArchive(selected, load, run)
  const plan = release.catalog.chapters.find(row => row.id === run.chapter)
  const chapter = release.story.chapters[run.chapter]
  if (!plan || !chapter || (run.battle && !chapter.missions.some(mission => mission.id === run.battle?.mission)) ||
      (run.bridge && (release.catalog.bridgeByChapter?.[plan.id] !== run.bridge.sortie || !release.catalog.sorties?.[run.bridge.sortie]))) {
    throw new Error('Saved chapter is unavailable in its archive')
  }
  return { release, plan }
}

export async function openEditionMemory(selected: LoadedEdition, load: (id: string) => Promise<LoadedEdition>, receipt: EditionMemory) {
  const release = await openEditionArchive(selected, load, receipt)
  const chapter = release.story.chapters[receipt.chapter]
  if (!chapter || chapter.missions.length || editionChapterScenes(chapter).length !== receipt.scenes.length) {
    throw new Error('Memory is unavailable in its archive')
  }
  return release
}

/** The backup must succeed before the new archive binding is returned to the writer. */
export function adoptEditionBook(available: LoadedEdition, current: LoadedEdition, progress: EditionProgress,
  backup: (prior: BookRef, progress: EditionProgress) => void): EditionProgress {
  const prior = available.release.continuity?.prior
  if (!prior || prior.release !== current.release.release || prior.sha256 !== current.manifestSha256 || !available.manifestSha256 ||
      editionSaveKey(available) !== editionSaveKey(current) || Object.keys(progress.runs).length || progress.relationshipRun ||
      Object.values(progress.appointments ?? {}).some(watch => watch >= editionRelationshipWatch(progress)) ||
      Object.values(progress.voyages ?? {}).some(voyage => voyage.phase !== 'home')) return progress
  backup(prior, progress)
  return { ...progress, book: { release: available.release.release, sha256: available.manifestSha256 } }
}
