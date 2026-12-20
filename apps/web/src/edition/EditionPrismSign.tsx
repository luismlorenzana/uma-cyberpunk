import { type EditionChapterPlan } from '@cyber/domain'
import type { LoadedEdition } from './load'
import { editionChapterBlock, type EditionProgress } from './progress'

export default function EditionPrismSign({ loaded, progress, side, busy, open }: {
  loaded: LoadedEdition
  progress: EditionProgress
  side: 'heart' | 'deed'
  busy: boolean
  open: (plan: EditionChapterPlan) => void
}) {
  const plan = loaded.catalog.chapters.find(row => (row.prism === `${side}-glimmer` || row.prism === `${side}-lit`) &&
    !editionChapterBlock(loaded, progress, row))
  if (!plan) return null
  return <button type="button" disabled={busy} onClick={() => open(plan)}>
    {progress.runs[plan.id] ? 'Resume ship sign' : 'View ship sign'}
  </button>
}
