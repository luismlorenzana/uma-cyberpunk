import { type EditionChapterPlan, type EditionCatalog } from '@cyber/domain'
import type { EditionProgress } from './progress'

export function editionPrismBlock(catalog: EditionCatalog, progress: EditionProgress, beat: NonNullable<EditionChapterPlan['prism']>) {
  const completed = (kind: NonNullable<EditionChapterPlan['prism']>) =>
    catalog.chapters.some(plan => plan.prism === kind && progress.completed.includes(plan.id))
  const claims = Object.values(progress.relationships ?? {})
  switch (beat) {
    case 'heart-glimmer':
      return claims.some(seat => seat.trusted || seat.romance || seat['true-love']) ? '' : 'Reach Deep Trust with a crewmate.'
    case 'heart-lit':
      return completed('heart-glimmer') && claims.some(seat => seat['true-love']) ? '' : 'Reach True Love and see the first Quarters sign.'
    case 'deed-glimmer':
      return catalog.chapters.some(plan => plan.kind === 'capital-settle' && progress.completed.includes(plan.id)) ? '' : 'Complete a capital settlement.'
    case 'deed-lit':
      return completed('deed-glimmer') && catalog.chapters.some(plan => plan.kind === 'lark' && progress.completed.includes(plan.id))
        ? '' : 'Finish Lark and see the first Bridge sign.'
    case 'whole':
      return 'Requires all six account Prism sides.'
  }
}
