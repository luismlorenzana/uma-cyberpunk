import { expect, it, vi } from 'vitest'
import { editionNightFlag, editionPartyFlag, type Chapter, type EditionChapterPlan } from '@cyber/domain'
import type { LoadedEdition } from './load'
import { advanceEditionChapter, beginEditionChapter, editionNightOutcome, editionSaveKey, editionSceneAnswers, freshEdition, readEditionProgress, recordEditionSceneAnswers } from './progress'

const flags = [editionPartyFlag(1), editionPartyFlag(2)]
const plan: EditionChapterPlan = { id: 'ne-boarding', kind: 'aboard', act: 'I', stage: 'ne1', world: 'port', number: 8,
  danger: 1, cast: [], leads: [], needs: ['ne-first-end', 'ne-second-end'], flags, battles: 0 }
const chapter: Chapter = { schemaVersion: 1, id: plan.id, world: plan.world, number: plan.number, leads: [], needs: plan.needs,
  danger: 1, scenes: [{ id: 'board', place: 'dock', trigger: { talk: 'dock' }, cast: [], steps: [] }], missions: [], debrief: { steps: [] } }
const edition = { release: { release: 'fixture', frame: true }, catalog: { partyRevision: 1, canonRevision: 1, pairs: [{ id: 'fixture-pair', aboard: plan.id, flags }] },
  story: { chapters: { [plan.id]: chapter } } } as unknown as LoadedEdition

it('reunites sisters only after both missions and commits both flags once', () => {
  const first = { ...freshEdition(), completed: [plan.needs[0]!] }
  expect(beginEditionChapter(edition, first, plan)).toBeUndefined()
  const ready = { ...first, completed: plan.needs }
  const run = beginEditionChapter(edition, ready, plan)!
  const started = { ...ready, runs: { [plan.id]: run } }
  expect(advanceEditionChapter(started, { ...run, flags: { [flags[0]!]: true } }, chapter, plan)).toBe(started)
  const all = { ...run, flags: Object.fromEntries(flags.map(flag => [flag, true])) }
  const boarded = advanceEditionChapter(started, all, chapter, plan)
  expect(boarded.completed).toContain(plan.id)
  expect(boarded.flags).toEqual(flags)
  expect(advanceEditionChapter(boarded, all, chapter, plan)).toBe(boarded)
})

it('keeps frame and authored progress apart and resumes from a pinned release', () => {
  const ready = { ...freshEdition(), completed: plan.needs }
  const run = beginEditionChapter(edition, ready, plan)!
  const next = { ...edition, release: { ...edition.release, release: 'next-fixture' } }
  expect(beginEditionChapter(next, { ...ready, runs: { [plan.id]: run } }, plan)?.release).toBe('fixture')
  expect(editionSaveKey(edition)).not.toBe(editionSaveKey({ ...edition, release: { ...edition.release, frame: false } }))
})

it('hydrates the GH1 device save without replacing paused battles or recorded chapters', () => {
  const pending = { 'ne-battle': { release: 'older-fixture', chapter: 'ne-battle', index: 0,
    battle: { mission: 'mission', actions: [] }, flags: {}, victories: [] } }
  const legacy = { version: 1, party: 4, completed: [plan.id], flags, runs: pending }
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(legacy) })
  try {
    expect(readEditionProgress('test-only')).toEqual({ ...legacy, housing: { installed: [], assignments: {} },
      engineering: { absoluteWatch: 0, rooms: {} }, boardingReleases: {} })
  } finally { vi.unstubAllGlobals() }
})

it('records a two-Uma visit only when both fresh decisions agree', () => {
  const duet = { ...plan, id: 'ne-duet-fixture', kind: 'duet', flags: [],
    duet: { id: 'fixture', members: ['seat-one', 'seat-two'], yes: ['ne-duet-one', 'ne-duet-two'] } } as EditionChapterPlan
  const scene = { ...chapter, id: duet.id }
  const run = { chapter: duet.id, release: 'fixture', index: 0, flags: {}, victories: [] }
  const starting = { ...freshEdition(), night: { watch: 2, used: 2, contacts: [] }, runs: { [duet.id]: run } }
  const declined = advanceEditionChapter(starting, { ...run, flags: { 'ne-duet-one': true } }, scene, duet)
  expect(declined.runs).toEqual({})
  expect(declined.completed).toEqual([])
  expect(declined.flags).toEqual([])
  expect(declined.night?.used).toBe(2)
  const agreed = advanceEditionChapter(starting, { ...run, flags: { 'ne-duet-one': true, 'ne-duet-two': true } }, scene, duet)
  expect(agreed.completed).toEqual([duet.id])
  expect(advanceEditionChapter(agreed, run, scene, duet)).toBe(agreed)
})

it('repairs a half-recorded boarding from its pinned release and keeps the original arrival position', () => {
  const damaged = { ...freshEdition(), completed: [...plan.needs, plan.id, 'later-chapter'], flags: [flags[0]!],
    boardingReleases: { [plan.id]: 'prior-fixture' } }
  const run = beginEditionChapter(edition, damaged, plan)!
  expect(run.release).toBe('prior-fixture')
  const started = { ...damaged, runs: { [plan.id]: run } }
  const repaired = advanceEditionChapter(started, { ...run, flags: Object.fromEntries(flags.map(flag => [flag, true])) }, chapter, plan)
  expect(repaired.completed).toEqual(damaged.completed)
  expect(repaired.flags).toEqual(flags)
  expect(repaired.runs).toEqual({})
  expect(beginEditionChapter(edition, repaired, plan)).toBeUndefined()
})

it('uses one authored personal-night outcome and keeps it after a reload', () => {
  const visit = { ...plan, id: 'ne-night-fixture', kind: 'night', member: 'seat-one', flags: [] } satisfies EditionChapterPlan
  const scene = { ...chapter, id: visit.id }
  const run = { chapter: visit.id, release: 'fixture', index: 0, flags: {}, victories: [] }
  const starting = { ...freshEdition(), runs: { [run.chapter]: run } }
  const friend = editionNightFlag(visit.member, 'friend')
  const heart = editionNightFlag(visit.member, 'heart')
  expect(advanceEditionChapter(starting, run, scene, visit)).toBe(starting)
  expect(advanceEditionChapter(starting, { ...run, flags: { [friend]: true, [heart]: true } }, scene, visit)).toBe(starting)
  const finished = advanceEditionChapter(starting, { ...run, flags: { [friend]: true } }, scene, visit)
  expect(finished.completed).toEqual([visit.id])
  expect(editionNightOutcome(finished, visit)).toBe('friend')
  expect(finished.flags).toEqual([friend])
})

it('records a friend-only night for the party evening without recording romance', () => {
  const visit = { ...plan, id: 'ne-night-fixture', kind: 'night', member: 'seat-one', romance: 'friend-only', flags: [] } satisfies EditionChapterPlan
  const scene = { ...chapter, id: visit.id }
  const run = { chapter: visit.id, release: 'fixture', index: 0, flags: {}, victories: [] }
  const starting = { ...freshEdition(), runs: { [run.chapter]: run } }
  const heart = editionNightFlag(visit.member, 'heart')
  expect(advanceEditionChapter(starting, { ...run, flags: { [heart]: true } }, scene, visit)).toBe(starting)
  for (const outcome of ['friend', 'declined'] as const) {
    const flag = editionNightFlag(visit.member, outcome)
    const done = advanceEditionChapter(starting, { ...run, flags: { [flag]: true } }, scene, visit)
    expect(done.completed).toEqual([visit.id])
    expect(done.flags).toEqual([flag])
    expect(editionNightOutcome(done, visit)).toBe(outcome)
  }
})

it('persists the active visit choices and clears the journal when going to the next scene', () => {
  const visit = { ...plan, id: 'ne-night-fixture', kind: 'night', member: 'seat-one', flags: [] } satisfies EditionChapterPlan
  const scene = { ...chapter, id: visit.id, scenes: [chapter.scenes[0]!, { ...chapter.scenes[0]!, id: 'later' }] }
  const run = { chapter: visit.id, release: 'fixture', index: 0, flags: {}, victories: [] }
  const starting = { ...freshEdition(), runs: { [run.chapter]: run } }
  const saved = recordEditionSceneAnswers(starting, run, [0, 2, 0, 1])
  expect(editionSceneAnswers(saved.runs[run.chapter]!)).toEqual([0, 2, 0, 1])
  expect(recordEditionSceneAnswers(saved, { ...run, release: 'older-fixture' }, [0, 2, 0, 1, 0])).toBe(saved)
  const continued = advanceEditionChapter(saved, saved.runs[run.chapter]!, scene, visit)
  expect(continued.runs[run.chapter]?.index).toBe(1)
  expect(editionSceneAnswers(continued.runs[run.chapter]!)).toEqual([])
  expect(recordEditionSceneAnswers(continued, run, [0, 2, 0, 1, 0])).toBe(continued)
})
