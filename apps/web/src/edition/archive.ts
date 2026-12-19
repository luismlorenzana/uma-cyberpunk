import { editionChapterScenes } from '@cyber/domain'
import type { LoadedEdition } from './load'
import { editionRelationshipWatch, editionSaveKey, type EditionProgress, type EditionRun } from './progress'
import type { EditionMemory } from './relationships'

type BookRef = NonNullable<EditionProgress['book']>

export type EditionProfileArchive = { book: LoadedEdition; successors: LoadedEdition[] }

const matchesBook = (edition: LoadedEdition, ref: BookRef) =>
  edition.release.release === ref.release && edition.manifestSha256 === ref.sha256

export function editionProfileUsesSelected(available: LoadedEdition, ref?: BookRef) {
  return ref ? matchesBook(available, ref) : !available.release.continuity
}

export async function openEditionArchive(selected: LoadedEdition, load: (release: string) => Promise<LoadedEdition>,
  ref: { release: string; sha256?: string }) {
  const archive = selected.release.release === ref.release ? selected : await load(ref.release)
  if (archive.release.release !== ref.release || editionSaveKey(archive) !== editionSaveKey(selected) ||
      (ref.sha256 && archive.manifestSha256 !== ref.sha256)) throw new Error('Edition archive does not match its saved reference')
  return archive
}

/** Untagged saves predate continuity and belong to the root of their profile's archive chain. */
export async function openEditionProfile(selected: LoadedEdition, load: (id: string) => Promise<LoadedEdition>,
  ref?: BookRef): Promise<EditionProfileArchive> {
  if (editionProfileUsesSelected(selected, ref)) return { book: selected, successors: [] }
  const pinned = ref && await openEditionArchive(selected, load, ref)
  const seen = new Set<string>()
  const successors: LoadedEdition[] = []
  let cursor = selected

  try {
    for (;;) {
      if (ref && pinned && matchesBook(cursor, ref)) return { book: pinned, successors: successors.reverse() }
      const prior = cursor.release.continuity?.prior
      if (!prior) return pinned ? { book: pinned, successors: [] } : { book: cursor, successors: successors.reverse() }
      seen.add(cursor.release.release)
      if (seen.has(prior.release)) throw new Error('Edition archive chain contains a cycle')
      successors.push(cursor)
      cursor = pinned && matchesBook(pinned, prior) ? pinned : await openEditionArchive(selected, load, prior)
    }
  } catch (error) {
    if (pinned) return { book: pinned, successors: [] }
    throw error
  }
}

export function pinEditionBook(edition: LoadedEdition, progress: EditionProgress): EditionProgress {
  return progress.book || edition.release.frame || !edition.manifestSha256 ? progress : {
    ...progress, book: { release: edition.release.release, sha256: edition.manifestSha256 },
  }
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

export function reconcileEditionBook({ book, successors }: EditionProfileArchive, progress: EditionProgress,
  cloudReconciled: boolean, backup: (prior: BookRef, progress: EditionProgress) => void): EditionProgress {
  if (!cloudReconciled) return progress
  let current = book
  let result = pinEditionBook(current, progress)
  for (const successor of successors) {
    const upgraded = adoptEditionBook(successor, current, result, backup)
    if (upgraded === result) break
    current = successor
    result = upgraded
  }
  return result
}
