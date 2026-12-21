import { newMember, newSave, parseSave, type CampaignBook } from '@cyber/domain'
import { expect, it, vi } from 'vitest'
import type { LoadedCampaign } from './load'
import { finishRankedDate, saveRankedDateAnswers, startRankedDate } from './picked-dates'

vi.mock('./dates', () => ({ dateEligible: () => true }))
vi.mock('../bonds/bonds', () => ({ giveRapport: (save: ReturnType<typeof newSave>) => ({ ...save, crew: save.crew.map(row => ({
  ...row, bond: { ...row.bond, rapport: 5 },
})) }) }))
const outfit = 9000001
const routes = ['first', 'second'].map(id => ({ id, scene: id + '-date', venues: ['dock'], rank: 1,
  accept: 'yes-stay', decline: 'no-thanks', title: id, morning: id + '-morning', rapport: 5 }))
const book = { dates: [{ companion: outfit, routes }], pairs: [], stationStory: {}, supply: { start: 'dock' } } as unknown as CampaignBook
const loaded = { book, release: { release: 'invented-ranked' } } as LoadedCampaign
const instance = '00000000-0000-4000-8000-000000000001'
const another = '00000000-0000-4000-8000-000000000002'
const first = () => {
  const state = newSave('captain', '2026-01-01T00:00:00Z')
  return { ...state, crew: [newMember(outfit)] }
}

it('pins the chosen date, reopens its saved cursor, and settles stay and decline without advancing unrelated state', () => {
  const initial = first()
  expect(startRankedDate(initial, loaded, 'second', 'other-port', instance)).toBe(initial)
  const art = { sha256: 'c'.repeat(64), bytes: 120 }
  const opened = startRankedDate(initial, loaded, 'second', 'dock', instance, art)
  expect(opened.campaignDay.pending?.scene).toBe('second-date')
  expect(startRankedDate(opened, loaded, 'first', 'dock', another)).toBe(opened)
  const paused = parseSave(JSON.parse(JSON.stringify(saveRankedDateAnswers(opened, loaded, 'second-date', instance, [1]))))
  expect(paused.station?.sceneRelease).toBe('invented-ranked')
  const morning = finishRankedDate(paused, loaded, 'second-date', instance, [{ kind: 'flag', flag: 'yes-stay', set: true }])
  expect(morning.campaignDay.pending?.scene).toBe('second-morning')
  const settled = finishRankedDate(morning, loaded, 'second-morning', instance, [])
  expect(settled.campaignDay.dateReceipts?.[0]).toMatchObject({ route: 'second', outcome: 'stayed', evening: [1], art })
  expect(finishRankedDate(settled, loaded, 'second-morning', instance, [])).toBe(settled)
  const second = startRankedDate(settled, loaded, 'first', 'dock', another)
  const decline = finishRankedDate(second, loaded, 'first-date', another, [{ kind: 'flag', flag: 'no-thanks', set: true }])
  expect(decline.campaignDay.dateReceipts?.at(-1)).toMatchObject({ outcome: 'declined', art: null })
  expect(decline.campaignDay.pending).toBeNull()
  expect(decline.campaignDay.day).toBe(initial.campaignDay.day)
  expect(decline.crew).toBe(settled.crew)
  expect(decline.ship).toEqual(initial.ship)
  expect(decline.wallet).toEqual(initial.wallet)
  expect(decline.mission).toBe(initial.mission)
})
