import type { CampaignBook, CampaignQuest, Scene } from '@cyber/domain'
import { scenePlaceName, type SceneHeading } from '../story/ScenePlayer'
import { nameOf } from '../story/runner'
import { dateVisitTitle } from './dates'
import type { CampaignNavigation } from './navigation'

export function chapterHeading(book: CampaignBook, quest: CampaignQuest, navigation?: CampaignNavigation): SceneHeading {
  const arc = book.recruits?.find(row => row.story.includes(quest.id))
  const act = navigation?.acts.get(quest.id)
  const chapter = arc ? 'Chapter ' + (arc.story.indexOf(quest.id) + 1) + ' of ' + arc.story.length : undefined
  const route = arc && nameOf(book.story, arc.outfit)
  const context = [act === 'Shared' ? undefined : act, route, chapter].filter(Boolean).join(' · ')
  return { title: quest.title, chapter: context || undefined }
}

export function sceneHeading(book: CampaignBook, scene: Scene, provided?: SceneHeading): SceneHeading {
  if (provided) return provided
  const quest = book.quests.find(row => row.scene === scene.id || row.sceneWhen?.scene === scene.id)
  if (quest) return chapterHeading(book, quest)
  for (const date of book.dates ?? []) {
    const visit = date.milestones.find(row => row.scene === scene.id || row.morning === scene.id)
      ?? (date.regular.scene === scene.id || date.regular.morning === scene.id ? date.regular : undefined)
    if (visit) return { title: dateVisitTitle(visit), chapter: visit.morning === scene.id ? 'Morning' : 'Personal visit' }
  }
  const arrival = book.supply?.ports.find(port => port.scene === scene.id)
  if (arrival) return { title: 'Arrival at ' + arrival.name }
  return { title: 'Dialogue' }
}

export function campaignScenePlace(book: CampaignBook, scene: Scene) {
  const location = book.management?.locations.find(row => row.id === scene.place)
  const port = book.supply?.ports.find(row => row.id === scene.place)
  return location?.title ?? port?.name ?? scenePlaceName(scene.place)
}
