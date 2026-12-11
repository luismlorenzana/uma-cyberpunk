import { expect, it } from 'vitest'
import { editionPartyFlag, type Chapter, type EditionChapterPlan } from '@cyber/domain'
import type { LoadedEdition } from './load'
import { advanceEditionChapter, beginEditionChapter, editionSaveKey, freshEdition } from './progress'

const flags = [editionPartyFlag(1), editionPartyFlag(2)]
const plan: EditionChapterPlan = { id: 'ne-boarding', kind: 'aboard', act: 'I', stage: 'ne1', world: 'port', number: 8,
  danger: 1, cast: [], leads: [], needs: ['ne-first-end', 'ne-second-end'], flags, battles: 0 }
const chapter: Chapter = { schemaVersion: 1, id: plan.id, world: plan.world, number: plan.number, leads: [], needs: plan.needs,
  danger: 1, scenes: [{ id: 'board', place: 'dock', trigger: { talk: 'dock' }, cast: [], steps: [] }], missions: [], debrief: { steps: [] } }
const edition = { release: { release: 'fixture', frame: true }, catalog: { partyRevision: 1, canonRevision: 1, pairs: [] },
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
