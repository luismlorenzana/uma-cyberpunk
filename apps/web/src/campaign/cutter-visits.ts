import { awayMembers, crewSpeaker, resting, seeScene, WATCHES_PER_DAY,
  type CampaignBook, type CutterVisit, type EffectStep, type Save } from '@cyber/domain'
import { applyStep } from '../mission/director'
import { canBookNightContact, finishNightContact, spendNightContact, watchesUntilNight } from './night-economy'
import { advanceStationWatches } from './watch'

const visitors = ({ uma, general, lieutenant, friendship }: CutterVisit) => friendship ? [lieutenant] : [uma, general, lieutenant]
const idle = (save: Save) => !save.mission && !save.pairScene && !save.campaignDay.pending

export function cutterVisitUnlocked(save: Save, book: CampaignBook, visit: CutterVisit, complete: ReadonlySet<string>) {
  const run = save.expedition
  if (run?.duo !== visit.duo || run.ship !== visit.ship || (!visit.friendship && save.captain.romance === 'friends') || complete.has(visit.quest)
    || (visit.completionFlag && save.story.flags.includes(visit.completionFlag))) return false
  const quest = book.quests.find(row => row.id === visit.quest)
  return !!quest?.after && complete.has(quest.after) && (quest.requires ?? []).every(id => complete.has(id))
    && !!quest.flags?.every(flag => save.story.flags.includes(flag)) && visit.seen.every(scene => save.story.seen.includes(scene))
}

export function cutterVisitFree(save: Save, book: CampaignBook, visit: CutterVisit) {
  const run = save.expedition
  if (!run || !idle(save)) return false
  const away = new Set(awayMembers(save.operations, save.squads))
  const aboard = new Set(run.members.map(member => member.role === 'uma' ? member.outfit : member.heroine))
  return visitors(visit).every(actor => {
    if (!aboard.has(actor)) return false
    const member = save.crew.find(row => crewSpeaker(row) === actor)
    return actor === visit.lieutenant || !!member && !away.has(member.outfit) && !resting(member)
  }) && canBookNightContact(save, book, visitors(visit))
}

export function waitForCutterNight(save: Save, book: CampaignBook, ship: string) {
  if (save.expedition?.ship !== ship || !idle(save)) return save
  return advanceStationWatches(save, book, watchesUntilNight(save, book) || WATCHES_PER_DAY)
}

export function startCutterVisit(save: Save, book: CampaignBook, id: string, day: number, complete: ReadonlySet<string>): Save {
  const visit = book.cutterVisits?.get(id)
  if (!visit || save.campaignDay.day !== day || watchesUntilNight(save, book)
    || !cutterVisitUnlocked(save, book, visit, complete) || !cutterVisitFree(save, book, visit)) return save
  const started = spendNightContact(save, book, visitors(visit))
  return { ...started, campaignDay: { ...started.campaignDay, pending: { kind: 'cutter-visit', scene: id } } }
}

export function finishCutterVisit(save: Save, book: CampaignBook, scene: string, day: number, effects: readonly EffectStep[]): Save {
  const visit = book.cutterVisits?.get(scene)
  const pending = save.campaignDay.pending
  if (!visit || save.expedition?.ship !== visit.ship || save.expedition.duo !== visit.duo || save.campaignDay.day !== day
    || pending?.kind !== 'cutter-visit' || pending.scene !== scene || save.story.seen.includes(scene)) return save
  const recorded = effects.reduce((s, step) => applyStep(s, book.story, step), save)
  const committed = visit.completionFlag && !recorded.story.flags.includes(visit.completionFlag)
    ? recorded : { ...recorded, story: seeScene(recorded.story, scene) }
  return finishNightContact(committed, book, visitors(visit), null)
}
