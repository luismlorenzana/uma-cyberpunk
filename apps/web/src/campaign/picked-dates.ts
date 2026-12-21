import { awayMembers, campaignSpeaker, campaignSupport, crewSpeaker, type EffectStep, type RankedDateCursor, type Save, type SocialMediaPin } from '@cyber/domain'
import { giveRapport } from '../bonds/bonds'
import { dateEligible } from './dates'
import type { LoadedCampaign } from './load'
import { stationOf, voyageCrew } from './watch'

export function rankedSceneRelease(save: Save | null | undefined): string | undefined {
  const pending = save?.campaignDay.pending
  const picked = pending?.kind === 'visit' || pending?.kind === 'morning' ? pending.picked : undefined
  return picked?.release ?? save?.salvage?.active?.release ??
    (save?.station?.recruit || pending || save?.station?.night?.mornings.length ? save.station?.sceneRelease : undefined)
}

export function rankedDate(loaded: LoadedCampaign, routeId: string) {
  for (const date of loaded.book.dates ?? []) {
    const route = date.routes?.find(row => row.id === routeId)
    if (route) return { date, route }
  }
}

export function rankedDateBlock(save: Save, loaded: LoadedCampaign, routeId: string, venue: string): string {
  const row = rankedDate(loaded, routeId)
  if (!row || !row.route.venues.includes(venue) || !loaded.book.stationStory) return 'Awaiting an authored date at this port.'
  if (save.campaignDay.pending || save.pairScene || save.mission || save.expedition) return 'Resume the activity in progress.'
  const member = save.crew.find(item => item.outfit === row.date.companion)
  if (!member || !dateEligible(save, loaded.book, row.date)) return 'Complete this relationship’s requirements.'
  const rank = Math.max(row.route.rank, row.date.overnightRank ?? 10)
  if (member.bond.rank < rank) return 'Requires relationship rank ' + rank
  if (save.captain.romance === 'friends') return 'Captain is set to friendship.'
  if (member.bond.path !== 'heart') return 'Choose Heart in this relationship first.'
  if (awayMembers(save.operations, save.squads).includes(member.outfit) || voyageCrew(save).has(crewSpeaker(member))) return 'This crew member is away.'
  const current = save.campaignSupply?.port ?? loaded.book.supply?.start
  if (current !== venue) return 'Travel to this port.'
  const ashore = campaignSupport(loaded.book, save).ashore.has(member.outfit)
  if (ashore && !loaded.book.sectors?.some(sector => sector.officer === member.outfit && sector.port === venue)) return 'This crew member is ashore at a different port.'
  return ''
}

export function startRankedDate(save: Save, loaded: LoadedCampaign, routeId: string, venue: string, instance: string, art: SocialMediaPin | null = null): Save {
  const row = rankedDate(loaded, routeId)
  if (!row || !/^[a-f0-9-]{36}$/.test(instance) || save.campaignDay.dateReceipts?.some(receipt => receipt.instance === instance) ||
      rankedDateBlock(save, loaded, routeId, venue)) return save
  const picked: RankedDateCursor = { instance, route: routeId, venue, release: loaded.release.release, answers: [], art }
  return { ...save, station: { ...stationOf(save, loaded.book), sceneRelease: picked.release },
    campaignDay: { ...save.campaignDay, pending: { kind: 'visit', companion: row.date.companion,
      scene: row.route.scene, morning: row.route.morning, picked } } }
}

function currentDate(save: Save, loaded: LoadedCampaign, scene: string, instance: string) {
  const run = save.campaignDay.pending
  if (!run || run.kind !== 'visit' && run.kind !== 'morning' || run.scene !== scene || run.picked?.instance !== instance ||
      run.picked.release !== loaded.release.release) return
  return { run, pick: run.picked }
}

export function saveRankedDateAnswers(save: Save, loaded: LoadedCampaign, scene: string, instance: string, answers: number[]): Save {
  const open = currentDate(save, loaded, scene, instance)
  if (!open || answers.length !== open.pick.answers.length + 1 || answers.length > 1024 ||
      open.pick.answers.some((value, i) => answers[i] !== value) || !answers.every(answer => Number.isSafeInteger(answer) && answer >= 0)) return save
  return { ...save, campaignDay: { ...save.campaignDay, pending: { ...open.run, picked: { ...open.pick, answers } } } }
}

export function finishRankedDate(save: Save, loaded: LoadedCampaign, scene: string, instance: string, effects: readonly EffectStep[], leave = false): Save {
  const open = currentDate(save, loaded, scene, instance)
  const row = open && rankedDate(loaded, open.pick.route)
  if (!open || !row || row.date.companion !== open.run.companion || !row.route.venues.includes(open.pick.venue)) return save
  if (scene !== (open.run.kind === 'morning' ? row.route.morning : row.route.scene)) return save
  const set = (flag: string) => {
    const last = effects.findLast(step => step.kind === 'flag' && step.flag === flag)
    return last?.kind === 'flag' && last.set
  }
  const accepted = set(row.route.accept), declined = set(row.route.decline)
  if (open.run.kind === 'visit' && !leave && accepted === declined) return save
  const stayed = open.run.kind === 'morning' || !leave && accepted
  if (stayed && open.run.kind === 'visit' && row.route.morning) {
    return { ...save, campaignDay: { ...save.campaignDay, pending: { kind: 'morning', companion: open.run.companion,
      scene: row.route.morning, picked: { ...open.pick, evening: open.pick.answers, answers: [] } } } }
  }
  const reward = stayed ? giveRapport(save, loaded.book.story, row.date.companion, row.route.rapport) : save
  const station = stationOf(reward, loaded.book)
  const actor = campaignSpeaker(loaded.book.allies, row.date.companion)
  const outcome: 'stayed' | 'declined' = stayed ? 'stayed' : 'declined'
  return { ...reward, station: { ...station, ...(stayed ? { lastContact: { ...station.lastContact, [actor]: save.campaignDay.day } } : {}) },
    campaignDay: { ...reward.campaignDay, pending: null,
      dateReceipts: [...reward.campaignDay.dateReceipts ?? [], { ...open.pick, outcome }].slice(-24) } }
}
