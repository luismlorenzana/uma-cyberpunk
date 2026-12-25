import { replayBattle, type BattleAction } from '@cyber/battle'
import { battle, unit } from '../../../../packages/battle/src/fixtures'
import { adoptEditionBook, openEditionArchive, openEditionMemory, openEditionProfile, openEditionRun, reconcileEditionBook } from './archive'
import { expect, it, vi } from 'vitest'
import { editionNightFlag, editionPartyFlag, type Chapter, type EditionChapterPlan, type EditionParty } from '@cyber/domain'
import { advanceEditionStation } from './fleet'
import type { LoadedEdition } from './load'
import { advanceEditionChapter, advanceEditionRelationshipWatch, beginEditionChapter, editionChapterBlock, finishEditionGround, editionBookingNights, editionHasVisitBooking, editionNightOutcome, editionNightUsage, editionRelationshipWatch, editionSaveKey, editionSceneAnswers, freshEdition, parseEditionProgress, readEditionProgress, reconcileEditionProgress, recordEditionGroundVictory, recordEditionSceneAnswers, type EditionRun } from './progress'

const flags: [string, string] = [editionPartyFlag(1), editionPartyFlag(2)]
const plan: EditionChapterPlan = { id: 'ne-boarding', kind: 'aboard', act: 'I', stage: 'ne1', world: 'port', number: 8,
  danger: 1, cast: [], leads: [], needs: ['ne-first-end', 'ne-second-end'], flags, battles: 0 }
const chapter: Chapter = { schemaVersion: 1, id: plan.id, world: plan.world, number: plan.number, leads: [], needs: plan.needs,
  danger: 1, scenes: [{ id: 'board', place: 'dock', trigger: { talk: 'dock' }, cast: [], steps: [] }], missions: [], debrief: { steps: [] } }
const edition = { release: { release: 'fixture', frame: true }, catalog: { partyRevision: 1, canonRevision: 1, parties: [],
    chapters: [...plan.needs.map((id, i) => ({ id, kind: 'lieutenant', party: i + 1 })), plan], pairs: [{ id: 'fixture-pair', aboard: plan.id, flags }] },
  story: { chapters: { [plan.id]: chapter } } } as unknown as LoadedEdition

it('reunites sisters only after both missions and commits both flags once', () => {
  const first = { ...freshEdition(), completed: [plan.needs[0]!] }
  expect(editionChapterBlock(edition, first, plan)).toBe('Finish Drive Off the Lieutenant · Party 2')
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

it('keeps a retired personal ending unavailable for new play', () => {
  const retired: EditionChapterPlan = { ...plan, id: 'ne-retired-ending', kind: 'personal-ending',
    act: 'IV', stage: 'ne4', member: 'seat-one', ending: { standing: 'trusted', title: 'The dock', defer: 'ending-deferred' } }
  const loaded = { ...edition, story: { ...edition.story, chapters: { ...edition.story.chapters, [retired.id]: { ...chapter, id: retired.id } } } }
  const progress = { ...freshEdition(), completed: retired.needs }
  expect(editionChapterBlock(loaded, progress, retired)).toBe('This personal ending is unavailable.')
  expect(beginEditionChapter(loaded, progress, retired)).toBeUndefined()
})

it('keeps frame and authored progress apart and resumes from a pinned release', () => {
  const ready = { ...freshEdition(), completed: plan.needs }
  const run = beginEditionChapter(edition, ready, plan)!
  const next = { ...edition, release: { ...edition.release, release: 'next-fixture' } }
  expect(beginEditionChapter(next, { ...ready, runs: { [plan.id]: run } }, plan)?.release).toBe('fixture')
  expect(editionSaveKey(edition)).not.toBe(editionSaveKey({ ...edition, release: { ...edition.release, frame: false } }))
})

it('opens soul editions in a fresh device and cloud slot', () => {
  const selected = { ...edition, release: { ...edition.release, release: 'soul-edition-r2-fixture', frame: false } }
  expect(editionSaveKey(selected, true)).toBe('cyber.edition.canon.v1.1.souls-1.authored')
  expect(editionSaveKey(selected, true)).not.toBe(editionSaveKey({ ...selected, release: { ...selected.release, release: 'fixture' } }, true))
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

it('counts an eligible visit toward the party evening without granting courtship', () => {
  const visit = { ...plan, id: 'ne-night-fixture', kind: 'night', member: 'seat-one', romance: 'ineligible', flags: [] } satisfies EditionChapterPlan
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


it('separates the 40-party relationship and operational watches without moving existing bookings', () => {
  const parties = Array.from({ length: 40 }, (_, index): EditionParty => ({
    number: index + 1, system: 'fixture', world: 'port', wave: 1, pair: 'fixture-pair',
    sister: index === 0 ? 2 : 1, leader: `seat-${index}-0`,
    seats: Array.from({ length: 5 }, (_, slot) => {
      const id = `seat-${index}-${slot}`
      return { id, board: 'uma', speaker: id, name: id, role: 'vanguard', job: 'engineer' }
    }),
  }))
  const catalog: LoadedEdition['catalog'] = { ...edition.catalog, chapters: [], parties, pairs: [{
    id: 'fixture-pair', system: 'fixture', aboard: plan.id, flags, parties: [1, 2],
    seats: parties.slice(0, 2).flatMap(party => party.seats.map(seat => seat.id)),
  }] }
  const start = freshEdition()
  const prior = { ...start, completed: [plan.id], flags, appointments: { visit: 2 }, night: { watch: 2, used: 1, contacts: ['seat-one'] },
    recovery: { 'seat-one': 2 }, engineering: { ...start.engineering, absoluteWatch: 2 } }
  expect(advanceEditionRelationshipWatch(prior)).toBe(prior)
  expect(editionRelationshipWatch(prior)).toBe(2)
  const split = reconcileEditionProgress(prior, catalog)
  expect(split.socialWatch).toBe(2)
  const operated = advanceEditionStation(split, catalog)
  expect(operated.engineering.absoluteWatch).toBe(3)
  expect(editionHasVisitBooking(operated, 'visit')).toBe(true)
  expect(editionNightUsage(operated)).toEqual(prior.night)
  const social = advanceEditionRelationshipWatch(operated)
  expect(social.engineering).toBe(operated.engineering)
  expect(social.recovery).toBe(operated.recovery)
  expect(editionHasVisitBooking(social, 'visit')).toBe(false)
  expect(editionNightUsage(social).used).toBe(0)
  expect(parseEditionProgress(JSON.parse(JSON.stringify(social)))?.socialWatch).toBe(3)
})


it('offers seven relationship nights without showing spent or reserved time as a move option', () => {
  const progress = { ...freshEdition(), socialWatch: 2, night: { watch: 2, used: 1, contacts: [] },
    appointments: { visit: 5, other: 8 }, engineering: { ...freshEdition().engineering, absoluteWatch: 50 } }
  expect(editionBookingNights(progress, 'visit')).toEqual([11, 14, 17, 20])
})

it('rehydrates the GH6 slot using the old ground board and preserves archived night choices through a safe carry', async () => {
  const mission = { id: 'fixture-deploy' } as Chapter['missions'][number]
  const groundPlan = { ...plan, kind: 'strike' as const, id: 'ne-ground', flags: [] }
  const visit = { ...chapter, id: 'ne-visit' }
  const old: LoadedEdition = {
    ...edition, manifestSha256: 'a'.repeat(64),
    release: { ...edition.release, schemaVersion: 1, release: 'fixture-gh6', frame: false },
    catalog: { ...edition.catalog, partyRevision: 575, canonRevision: 1664, chapters: [groundPlan] },
    story: { ...edition.story, chapters: { [groundPlan.id]: { ...chapter, id: groundPlan.id, missions: [mission] }, [visit.id]: visit } },
  }
  const next: LoadedEdition = {
    ...old, manifestSha256: 'b'.repeat(64),
    release: { ...old.release, release: 'fixture-successor', schemaVersion: 2,
      continuity: { profile: { partyRevision: 575, canonRevision: 1664 }, prior: { release: old.release.release, sha256: old.manifestSha256! } } },
    catalog: { ...old.catalog, partyRevision: 576, chapters: [{ ...groundPlan, danger: 4 }] },
  }
  const input = battle([unit('leader', 'squad', 0, { ref: { id: 'seat-a', kind: 'standin' } }), unit('opponent', 'enemy', 0)],
    { seed: 'saved-ground', objective: { kind: 'hold', rounds: 3 } })
  const actions: BattleAction[] = [
    { kind: 'turn', unit: replayBattle(input, []).state.active!, act: { kind: 'wait' }, face: 'N' },
  ]
  const run: EditionRun = { chapter: groundPlan.id, release: old.release.release, index: 0, flags: {}, victories: [],
    battle: { mission: mission.id, input, actions, started: true, locked: true } }
  const memory = { chapter: visit.id, release: old.release.release, scenes: ['AB'], title: 'Saved visit', participants: ['seat-a'] }
  const legacy = { ...freshEdition(), socialWatch: 6, engineering: { ...freshEdition().engineering, absoluteWatch: 10 },
    flags, completed: ['ne-aboard'], housing: { installed: [], assignments: { 'seat-a': 'berth-a' } },
    runs: { [run.chapter]: run }, appointments: { [visit.id]: 8 }, memories: { [visit.id]: memory } }
  const state = parseEditionProgress(JSON.parse(JSON.stringify(legacy)))!
  const load = vi.fn(async () => old)
  const backup = vi.fn()
  expect(editionSaveKey(next)).toBe('cyber.edition.v1.575.1664.authored')
  expect((await openEditionProfile(next, load, state.book)).book).toBe(old)
  expect(adoptEditionBook(next, old, state, backup)).toBe(state)
  const stored = beginEditionChapter(next, state, next.catalog.chapters[0]!)!
  const opened = await openEditionRun(next, load, stored)
  expect(opened.plan).toBe(groundPlan)
  const replay = replayBattle(input, actions)
  expect(replay.error).toBeNull()
  expect(replayBattle(stored.battle!.input, stored.battle!.actions)).toEqual(replay)
  const finished = [...stored.battle!.actions]
  for (let i = 0; i < 20; i++) {
    const { state } = replayBattle(stored.battle!.input, finished)
    if (state.result) break
    finished.push({ kind: 'turn', unit: state.active!, act: { kind: 'none' }, face: 'N' })
  }
  const won = { ...stored, battle: { ...stored.battle!, actions: finished } }
  const recorded = recordEditionGroundVictory(state, won, opened.plan.act)
  expect(recorded.groundWins).toEqual([mission.id])
  expect(recorded.xp?.['seat-a']).toBeGreaterThan(0)
  expect(recordEditionGroundVictory(recorded, won, opened.plan.act)).toBe(recorded)
  const cleared = { ...won.battle, result: 'squad' as const }
  const credited = { ...recorded, runs: { [run.chapter]: { ...won, battle: cleared } } }
  const continued = finishEditionGround(credited, cleared, old.story.chapters[run.chapter]!, opened.plan, old.catalog)
  expect(continued.completed).toContain(run.chapter)
  expect(continued.xp).toBe(recorded.xp)
  expect(continued.workshop).toBe(recorded.workshop)
  expect(finishEditionGround(continued, cleared, old.story.chapters[run.chapter]!, opened.plan, old.catalog)).toBe(continued)
  const forged = { ...cleared, actions: [] }
  const interrupted = { ...credited, runs: { [run.chapter]: { ...won, battle: forged } } }
  expect(finishEditionGround(interrupted, forged, old.story.chapters[run.chapter]!, opened.plan, old.catalog)).toBe(interrupted)
  expect(recorded.socialWatch).toBe(state.socialWatch)
  for (const error of ['offline', 'missing archive']) {
    await expect(openEditionRun(next, async () => { throw new Error(error) }, stored)).rejects.toThrow(error)
    expect(state.runs[run.chapter]!.release).toBe(old.release.release)
  }
  const booked = { ...state, runs: {} }
  expect(adoptEditionBook(next, old, booked, backup)).toBe(booked)
  const safe = { ...booked, appointments: {} }
  expect(() => adoptEditionBook(next, old, safe, () => { throw new Error('Storage full') })).toThrow('Storage full')
  expect(safe.book).toBeUndefined()
  const carried = adoptEditionBook(next, old, safe, backup)
  expect(backup).toHaveBeenCalledWith(next.release.continuity!.prior, safe)
  expect(carried).toEqual({ ...safe, book: { release: next.release.release, sha256: next.manifestSha256 } })
  expect(await openEditionMemory(next, load, carried.memories![visit.id]!)).toBe(old)
  expect(await openEditionArchive(old, async () => next, carried.book!)).toBe(next)

  const latest: LoadedEdition = {
    ...next, manifestSha256: 'c'.repeat(64),
    release: { ...next.release, release: 'fixture-latest', continuity: {
      profile: next.release.continuity!.profile,
      prior: { release: next.release.release, sha256: next.manifestSha256! },
    } },
  }
  const archives = vi.fn(async (id: string) => {
    const book = [old, next, latest].find(book => book.release.release === id)
    if (!book) throw new Error('Archive missing')
    return book
  })
  const verified = await openEditionProfile(latest, archives)
  expect(verified).toEqual({ book: old, successors: [next, latest] })
  expect((await openEditionRun(verified.book, archives, stored)).release).toBe(old)
  const snapshots = vi.fn()
  expect(reconcileEditionBook(verified, safe, false, snapshots)).toBe(safe)
  expect(snapshots).not.toHaveBeenCalled()
  const pinned = reconcileEditionBook(verified, state, true, snapshots)
  expect(pinned.book).toEqual(next.release.continuity!.prior)
  expect(pinned.runs).toEqual(state.runs)
  expect(snapshots).not.toHaveBeenCalled()

  const updated = reconcileEditionBook(verified, safe, true, snapshots)
  expect(updated.book).toEqual({ release: latest.release.release, sha256: latest.manifestSha256 })
  expect(snapshots.mock.calls.map(([ref]) => ref.release)).toEqual([old.release.release, next.release.release])
  expect(await openEditionProfile(old, archives, updated.book)).toEqual({ book: latest, successors: [] })

  const brokenChain = async (id: string) => {
    if (id === next.release.release) throw new Error('Archive missing')
    return archives(id)
  }
  await expect(openEditionProfile(latest, brokenChain)).rejects.toThrow('Archive missing')
  expect(await openEditionProfile(latest, brokenChain, pinned.book)).toEqual({ book: old, successors: [] })
  await expect(openEditionArchive(next, load, { release: old.release.release, sha256: '0'.repeat(64) })).rejects.toThrow('saved reference')
})

it('opens the local ship signs from qualifying receipts and keeps Lark behind account completion', async () => {
  const makePlan = (prism: NonNullable<EditionChapterPlan['prism']>): EditionChapterPlan => ({
    ...plan, id: 'ne-fixture-' + prism, kind: prism === 'whole' ? 'true-ending' : 'prism',
    prism, act: 'IV', stage: 'ne4', needs: prism === 'whole' ? ['ne-fixture-lark'] : [], flags: [],
  })
  const heart = makePlan('heart-glimmer'), heartLit = makePlan('heart-lit'), deed = makePlan('deed-glimmer')
  const deedLit = makePlan('deed-lit'), whole = makePlan('whole')
  const capital: EditionChapterPlan = { ...plan, id: 'ne-fixture-capital', kind: 'capital-settle' }
  const lark: EditionChapterPlan = { ...plan, id: 'ne-fixture-lark', kind: 'lark' }
  const paths = [heart, heartLit, deed, deedLit, whole]
  const archive: LoadedEdition = { ...edition, catalog: { ...edition.catalog, chapters: [...paths, capital, lark] },
    story: { ...edition.story, chapters: Object.fromEntries(paths.map(row => [row.id, { ...chapter, id: row.id, needs: row.needs }])) } }
  const progress = freshEdition()
  expect(beginEditionChapter(archive, progress, heart)).toBeUndefined()
  expect(beginEditionChapter(archive, progress, deed)).toBeUndefined()
  let qualified: typeof progress = { ...progress, completed: [capital.id, lark.id], relationships: { 'fixture-seat': { trusted: true, 'true-love': true } } }
  expect(beginEditionChapter(archive, qualified, heartLit)).toBeUndefined()
  expect(beginEditionChapter(archive, qualified, deedLit)).toBeUndefined()
  for (const sign of [heart, heartLit, deed, deedLit]) {
    const run = beginEditionChapter(archive, qualified, sign)!
    expect(run.release).toBe(archive.release.release)
    const paused = { ...qualified, runs: { ...qualified.runs, [sign.id]: run } }
    const newer = { ...archive, release: { ...archive.release, release: 'newer-fixture' } }
    const reopened = await openEditionRun(newer, async id => {
      expect(id).toBe(archive.release.release)
      return archive
    }, run)
    qualified = advanceEditionChapter(paused, run, reopened.release.story.chapters[sign.id]!, reopened.plan, reopened.release.catalog)
    expect(qualified.completed.filter(id => id === sign.id)).toHaveLength(1)
    expect(advanceEditionChapter(qualified, run, reopened.release.story.chapters[sign.id]!, reopened.plan)).toBe(qualified)
  }
  expect(editionChapterBlock(archive, qualified, whole)).toBe('Requires all six account Prism sides.')
  expect(beginEditionChapter(archive, qualified, whole)).toBeUndefined()
  expect(editionRelationshipWatch(qualified)).toBe(editionRelationshipWatch(progress))
  expect(qualified.engineering.absoluteWatch).toBe(progress.engineering.absoluteWatch)
})
