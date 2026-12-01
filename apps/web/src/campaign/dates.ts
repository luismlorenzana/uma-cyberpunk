import { awayMembers, BOND_TUNING, campaignSupport, seeScene, setFlag, crewSpeaker, type Bond, type CampaignBook, type CampaignDate, type DateMilestone, type DateVisit, type EffectStep, type Save } from '@cyber/domain'
import { applyBondEffect, giveRapport } from '../bonds/bonds'
import { applyStep } from '../mission/director'
import type { BondEffect } from '../story/runner'
import { questComplete } from './quests'
import { stationOf, voyageCrew } from './watch'

function cleared(save: Save, book: CampaignBook, id: string): boolean {
  const quest = book.quests.find((entry) => entry.id === id)
  return !!quest && questComplete(save, quest, book)
}

export function dateEntryRequirements(book: CampaignBook, date: CampaignDate): string[] {
  const ally = book.allies?.find(row => row.member === date.companion)
  const quarters = ally && book.fourAct?.arcs.get(ally.partner)?.rehabilitation?.quarters
  return quarters && quarters !== date.after ? [date.after, quarters] : [date.after]
}

export function dateEligible(save: Save, book: CampaignBook, date: CampaignDate): boolean {
  return !save.expedition && save.crew.some(({ outfit }) => outfit === date.companion)
    && dateEntryRequirements(book, date).every(id => cleared(save, book, id))
}

/** Rapport carries past a closed rank gate. Count the remaining cost across every intervening rank. */
export function rapportToRank(bond: Bond, rank: number): number {
  let required = 0
  for (let step = bond.rank + 1; step <= rank; step++) required += BOND_TUNING.toRank[step] ?? 0
  return Math.max(0, required - bond.rapport)
}

/** Earlier releases generated some display titles from their scene IDs. Keep the scene data intact. */
export function dateVisitTitle(visit: DateVisit | DateMilestone) {
  const generated = /^rs\s+\d{6}\s+(?:(?:ca|captain)\s+)?(.+)$/i.exec(visit.title)?.[1]
  if (!generated) return visit.title
  if (!/^\d+$/.test(generated)) return generated[0]!.toUpperCase() + generated.slice(1)
  if (!('rank' in visit)) return 'Cabin visit'
  const milestones: Partial<Record<number, string>> = {
    1: 'First private visit', 4: 'Getting to know each other', 6: 'Growing closer',
    [BOND_TUNING.pathRank]: 'Choose your relationship', 10: 'An established bond',
  }
  return milestones[visit.rank] ?? 'Relationship milestone'
}

export function dateMeetingPort(save: Save, book: CampaignBook, date: CampaignDate) {
  if (campaignSupport(book, save).ashore.has(date.companion)) {
    return book.sectors?.find(({ officer }) => officer === date.companion)?.port
  }
  const earned = date.milestones.find(({ scene }) => !save.story.seen.includes(scene))
  const rank = save.crew.find(({ outfit }) => outfit === date.companion)?.bond.rank ?? 0
  return earned?.port && rank >= earned.rank && (!earned.after || cleared(save, book, earned.after)) ? earned.port : undefined
}

export function dateAvailable(save: Save, book: CampaignBook, date: CampaignDate): boolean {
  if (!dateEligible(save, book, date) || awayMembers(save.operations, save.squads).includes(date.companion)) return false
  const member = save.crew.find(row => row.outfit === date.companion)
  if (member && voyageCrew(save).has(crewSpeaker(member))) return false
  const current = save.campaignSupply?.port ?? book.supply?.start
  if (campaignSupport(book, save).ashore.has(date.companion)) return !!current && dateMeetingPort(save, book, date) === current
  if (!book.stationStory) return true
  const home = stationOf(save, book).anchor
  return current === home || !!current && dateMeetingPort(save, book, date) === current
}

export function dateProgress(save: Save, book: CampaignBook, date: CampaignDate) {
  const bond = save.crew.find(({ outfit }) => outfit === date.companion)!.bond
  const milestone = date.milestones.find(({ scene }) => !save.story.seen.includes(scene))
  const ready = milestone && bond.rank >= milestone.rank && (!milestone.after || cleared(save, book, milestone.after))
    && (!milestone.port || milestone.port === (save.campaignSupply?.port ?? book.supply?.start))
  return { bond, milestone, visit: ready ? milestone : date.regular }
}

/** Credits earlier campaign progress and newly completed quests using the same one-time markers. */
export function creditCampaignDates(save: Save, book: CampaignBook): Save {
  let next = save
  for (const date of book.dates ?? []) {
    if (!cleared(next, book, date.after) || !next.crew.some(({ outfit }) => outfit === date.companion)) continue
    for (const milestone of date.milestones) {
      if (!milestone.legacyFlag || !next.story.flags.includes(milestone.legacyFlag) || next.story.seen.includes(milestone.scene)) continue
      next = giveRapport({ ...next, story: seeScene(next.story, milestone.scene) }, book.story, date.companion, milestone.rapport)
    }
    for (const award of date.awards) {
      const key = `captain-rapport-${date.companion}-${award.quest}`
      if (next.story.flags.includes(key) || !cleared(next, book, award.quest)) continue
      next = giveRapport({ ...next, story: setFlag(next.story, key) }, book.story, date.companion, award.rapport)
    }
  }
  return next
}

export function dateScene(date: CampaignDate, scene: string): DateVisit | undefined {
  return [...date.milestones, date.regular].find((visit) => visit.scene === scene || visit.morning === scene)
}

export function chooseDatePath(save: Save, book: CampaignBook, date: CampaignDate, day: number, scene: string, path: 'trust' | 'heart'): Save {
  const pending = save.campaignDay.pending
  if (save.campaignDay.day !== day || pending?.kind !== 'visit' || pending.scene !== scene || pending.companion !== date.companion
    || pending.pathChoice || !dateAvailable(save, book, date) || path === 'heart' && save.captain.romance === 'friends') return save
  const ready = dateProgress(save, book, date)
  if (!ready.milestone || ready.visit !== ready.milestone || ready.visit.scene !== scene || ready.milestone.rank !== BOND_TUNING.pathRank) return save
  return { ...save, campaignDay: { ...save.campaignDay, pending: { ...pending, pathChoice: path } } }
}

export function recordDateScene(save: Save, book: CampaignBook, date: CampaignDate, scene: string,
  effects: readonly EffectStep[], bonds: readonly BondEffect[]): Save {
  if (save.story.seen.includes(scene) || !dateScene(date, scene)) return save
  const milestone = date.milestones.find((visit) => visit.scene === scene)
  const next = effects.reduce((state, step) => applyStep(state, book.story, step), save)
  const relationship = milestone?.relationship
  const selected = relationship && effects.find(step => step.kind === 'flag' && step.set && (step.flag === relationship.heart || step.flag === relationship.trust))
  if (relationship && !selected) return next
  const marked = { ...next, story: seeScene(next.story, scene) }
  if (!milestone) return marked
  const rapport = giveRapport(marked, book.story, date.companion, milestone.rapport)
  const authoredPath: BondEffect[] = relationship && selected?.kind === 'flag'
    ? [{ kind: 'path', path: selected.flag === relationship.heart ? 'heart' : 'trust' }] : []
  return [...bonds, ...authoredPath].reduce((state, effect) => applyBondEffect(state, book.story, date.companion, effect), rapport)
}
