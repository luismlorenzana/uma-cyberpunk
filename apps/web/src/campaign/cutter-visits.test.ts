import { firstStation, newMember, newSave, parseCampaignBook, STAND_IN_FILES, WATCHES_PER_DAY,
  type CampaignBook, type CutterVisit, type ExpeditionRun } from '@cyber/domain'
import { expect, it } from 'vitest'
import { cutterVisitUnlocked, finishCutterVisit, startCutterVisit } from './cutter-visits'

const shared: CutterVisit = { quest: 'shared-visit', duo: 'pair', ship: 'cutter', uma: 9000001,
  general: 'general', lieutenant: 'lieutenant', seen: ['earlier-visit'], completionFlag: 'shared-end' }
const friendship: CutterVisit = { ...shared, quest: 'friendship-visit', seen: [], friendship: true, completionFlag: 'friend-end' }
const opening = { id: 'opening', title: 'Opening', scene: 'sw1-ch1-s1' }

function setup() {
  const parsed = parseCampaignBook({ ...STAND_IN_FILES, 'campaign.json': { schemaVersion: 1,
    draft: true, opening: opening.id, quests: [opening], assets: [], art: [] } })
  const book: CampaignBook = { ...parsed, cutterVisits: new Map([[shared.quest, shared], [friendship.quest, friendship]]),
    stationStory: { transition: new Map(), observances: new Map(), commandWatches: new Map() },
    quests: [opening, { id: shared.quest, title: 'Shared evening', scene: shared.quest, after: 'secured',
      requires: ['returned', 'ride'], flags: ['residence', 'consent'] },
    { id: friendship.quest, title: 'Check in', scene: friendship.quest, after: 'secured', flags: ['returned-flag'] }] }
  const expedition: ExpeditionRun = { duo: 'pair', ship: 'cutter', fuel: 6, provisions: 6, members: [
    { role: 'uma', outfit: 9000001 }, { role: 'boss-ally', heroine: 'general' }, { role: 'medic', heroine: 'lieutenant' },
  ] }
  const initial = newSave('test', '2026-11-30T00:00:00Z')
  const save = { ...initial, expedition, station: { ...firstStation(1), absoluteWatch: WATCHES_PER_DAY - 1 },
    crew: [newMember(9000001), { ...newMember(10000001), heroine: 'general', expeditionOnly: true as const }],
    story: { ...initial.story, flags: ['residence', 'consent', 'returned-flag'], seen: ['earlier-visit'] } }
  const complete = new Set(['secured', 'returned', 'ride'])
  return { book, save, complete }
}

it('keeps the shared invitation gated by consent while a check-in remains available on the friendship path', () => {
  const { book, save, complete } = setup()
  const friends = { ...save, captain: { ...save.captain, romance: 'friends' as const } }
  expect(cutterVisitUnlocked(save, book, shared, complete)).toBe(true)
  expect(cutterVisitUnlocked(friends, book, shared, complete)).toBe(false)
  expect(cutterVisitUnlocked(friends, book, friendship, complete)).toBe(true)
  for (const flag of ['consent', 'residence']) {
    const blocked = { ...save, story: { ...save.story, flags: save.story.flags.filter(row => row !== flag) } }
    expect(startCutterVisit(blocked, book, shared.quest, 1, complete)).toBe(blocked)
  }
})

it('settles only the authored visit result and survives an attempt to repeat it', () => {
  const { book, save, complete } = setup()
  const pending = startCutterVisit(save, book, friendship.quest, 1, complete)
  expect(pending.campaignDay.pending).toEqual({ kind: 'cutter-visit', scene: friendship.quest })
  const deferred = finishCutterVisit(pending, book, friendship.quest, 1, [])
  expect(deferred.story.seen).not.toContain(friendship.quest)
  const accepted = finishCutterVisit(pending, book, friendship.quest, 1,
    [{ kind: 'flag', flag: 'friend-end', set: true }])
  expect(accepted.story.seen).toContain(friendship.quest)
  expect(accepted.story.flags).toContain('friend-end')
  expect(accepted.story.flags).not.toContain('shared-end')
  expect(startCutterVisit(accepted, book, friendship.quest, 1, complete)).toBe(accepted)
})
