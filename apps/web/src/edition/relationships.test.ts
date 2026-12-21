import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { playScene } from '../story/runner'
import EditionCalendar from './EditionCalendar'
import EditionOperations from './EditionOperations'
import { canonicalJournal } from './CanonicalMenu'
import EditionRelationshipBook from './EditionRelationshipBook'
import { openEditionMemory, openEditionProfile, openEditionRun, pinEditionBook, reconcileEditionBook } from './archive'
import { describe, expect, it } from 'vitest'
import { commandStart, editionPartyFlag, resumeCommand, type EditionCatalog, type EditionChapterPlan,
  type EditionRelationshipActivity, type EditionSeat, type EditionSortie, type Chapter, type Mission } from '@cyber/domain'
import { advanceEditionStation, editionCrewAtStation, issueEditionOrder, launchEditionBridge, retryEditionBridge, settleEditionBridge } from './fleet'
import { commitEditionGround, prepareEditionGround, retryEditionGround } from './ground'
import type { LoadedEdition } from './load'
import { advanceEditionChapter, advanceEditionRelationshipWatch, beginEditionChapter, startEditionPickedDate, editionAcceptRun, editionCancelVisit, editionChapterBlock, editionPickedDateBlock, editionReservedWatch, editionScheduleVisit,
  editionVisitBlock, editionVisitContacts, editionVisitSlots, freshEdition, parseEditionProgress, recordEditionSceneAnswers,
  reconcileEditionProgress, type EditionProgress, type EditionRun } from './progress'
import { beginEditionRelationship, canonicalEditionRelationshipLabel, consumeEditionRest, decodeEditionAnswers, editionActivities, editionActivityBlock,
  editionBridgeReadiness, editionGroundReadiness, editionMorale, editionStanding,
  endEditionRelationship, finishEditionRelationshipScene, saveEditionRelationshipAnswers } from './relationships'

const crew: EditionSeat[] = Array.from({ length: 10 }, (_, index) => ({ id: 'actor-' + index, board: 'uma',
  speaker: 'actor-' + index, name: 'Officer ' + index, role: 'vanguard', job: 'engineer', romance: 'yes' }))
const member = crew[0]!.id
const bond = { id: 'ne-bond', kind: 'bond', member, needs: [] } as unknown as EditionChapterPlan
const night = { id: 'ne-night', kind: 'night', member, flags: [], needs: [bond.id] } as unknown as EditionChapterPlan
const flags: [string, string] = [editionPartyFlag(1), editionPartyFlag(2)]
const flag = 'ne-night-actor-0-heart'
const activities: EditionRelationshipActivity[] = [
  { chapter: 'ne-social-talk', title: 'Talk', kind: 'talk', threshold: 0 },
  { chapter: 'ne-social-port', title: 'At port', kind: 'talk', threshold: 0, watch: 'free', ports: ['port'] },
  { chapter: 'ne-social-romance', title: 'Milestone', kind: 'romance', threshold: 60, accept: 'ne-social-romance-accepted' },
  { chapter: 'ne-social-love', title: 'Milestone', kind: 'true-love', threshold: 150, accept: 'ne-social-love-accepted' },
]
const make = (id: string): Chapter => ({ schemaVersion: 1, id, world: 'port', number: 8, leads: [], needs: [], danger: 1,
  scenes: [{ id: id + '-scene', place: 'dock', trigger: { talk: 'dock' }, cast: [], steps: [] }], missions: [], debrief: { steps: [] } })
const book = {
  release: { release: 'fixture' },
  catalog: {
    chapters: [bond, night],
    parties: [0, 1].map(i => ({ number: i + 1, pair: 'fixture-pair', world: 'port', system: 'fixture',
      sister: i ? 1 : 2, leader: crew[i * 5]!.id, wave: 1, seats: crew.slice(i * 5, (i + 1) * 5) })),
    pairs: [{ id: 'fixture-pair', system: 'fixture', parties: [1, 2], aboard: 'ne-aboard', flags, seats: crew.map(seat => seat.id) }],
    relationships: { profiles: { [member]: activities }, rest: { [night.id]: { seat: member, flag, morning: { scene: 'fixture', step: 'steps[0]' } } } },
  },
  story: { chapters: Object.fromEntries([night.id, ...activities.map(row => row.chapter)].map(id => [id, make(id)])) },
} as unknown as LoadedEdition
const start = () => reconcileEditionProgress({ ...freshEdition(), flags, completed: ['ne-aboard', bond.id], socialWatch: 1,
  rapport: { [member]: 150 } }, book.catalog)

function finish(state: EditionProgress, response: Record<string, boolean>, amount = 0) {
  return finishEditionRelationshipScene(state, book, state.relationshipRun!, response, amount)
}

describe('edition relationships', () => {
  it('selects contextual conversations, resumes the choice, and pays once without changing Engineering', () => {
    const previous = start()
    expect(editionActivities(previous, book, member)[0]?.chapter).toBe('ne-social-port')
    expect(beginEditionRelationship(previous, book, member, 'ne-social-talk')).toBe(previous)
    const started = beginEditionRelationship(previous, book, member, 'ne-social-port')
    const paused = saveEditionRelationshipAnswers(started, started.relationshipRun!, [0, 1])
    const loaded = parseEditionProgress(JSON.parse(JSON.stringify(paused)))!
    expect(loaded.relationshipRun?.answers).toEqual([0, 1])
    const completed = finish(loaded, {}, 10)
    expect(completed.rapport?.[member]).toBe(160)
    expect(completed.memories?.['ne-social-port']).toMatchObject({ release: 'fixture', scenes: ['01'] })
    expect(completed.engineering).toBe(loaded.engineering)
    expect(beginEditionRelationship(completed, book, member, 'ne-social-port')).toBe(completed)
    expect(finishEditionRelationshipScene(completed, book, started.relationshipRun!, {}, 10)).toBe(completed)
  })

  it('offers a chapter-triggered conversation only after its prerequisite, ahead of the portable talk', () => {
    const before = start()
    const chapters = book.story.chapters
    const current = activities[1]!
    const { ports: _ports, watch: _watch, ...context } = current
    const triggered: LoadedEdition = { ...book, catalog: { ...book.catalog, relationships: {
      ...book.catalog.relationships!, profiles: { [member]: [activities[0]!, context] },
    } }, story: { ...book.story, chapters: { ...chapters, [context.chapter]: { ...chapters[context.chapter]!, needs: ['ne-fixture-return'] } } } }
    expect(editionActivities(before, triggered, member)[0]?.chapter).toBe('ne-social-talk')
    const returned = { ...before, completed: [...before.completed, 'ne-fixture-return'] }
    expect(editionActivities(returned, triggered, member)[0]?.chapter).toBe(context.chapter)
    expect(beginEditionRelationship(returned, triggered, member, 'ne-social-talk')).toBe(returned)
  })

  it('releases only the reserved milestone action when the player declines or ends it', () => {
    const before = { ...start(), socialWatch: 2, night: { watch: 2, used: 1, contacts: ['another-seat'] } }
    const started = beginEditionRelationship(before, book, member, 'ne-social-romance')
    expect(started.night).toEqual({ watch: 2, used: 2, contacts: ['another-seat'] })
    const reloaded = parseEditionProgress(JSON.parse(JSON.stringify(started)))!
    expect(finish(reloaded, {}).night).toEqual(before.night)
    expect(endEditionRelationship(reloaded, 'ne-social-romance').night).toEqual(before.night)
    const nextWatch = { ...reloaded, socialWatch: 5, night: { watch: 5, used: 1, contacts: ['third-seat'] } }
    expect(finish(nextWatch, {}).night).toBe(nextWatch.night)
    const accepted = finish(reloaded, { 'ne-social-romance-accepted': true })
    expect(accepted.night?.used).toBe(2)
  })

  it('banks rapport, records consent separately, and waits for the first accepted night chapter before True Love', () => {
    const previous = start()
    expect(beginEditionRelationship(previous, book, member, 'ne-social-love')).toBe(previous)
    const declined = finish(beginEditionRelationship(previous, book, member, 'ne-social-romance'), {})
    expect(declined.freeWatch?.used).toBe(0)
    expect(editionStanding(declined, member)).toBe('crew')
    expect(declined.memories?.['ne-social-romance:declined']?.declined).toBe(true)
    expect(beginEditionRelationship(declined, book, member, 'ne-social-romance')).toBe(declined)
    const tomorrow = { ...declined, socialWatch: 4 }
    const partner = finish(beginEditionRelationship(tomorrow, book, member, 'ne-social-romance'), { 'ne-social-romance-accepted': true })
    expect(editionStanding(partner, member)).toBe('romance')
    expect(beginEditionRelationship(partner, book, member, 'ne-social-love')).toBe(partner)
    const ready = { ...partner, completed: [...partner.completed, night.id] }
    const committed = finish(beginEditionRelationship(ready, book, member, 'ne-social-love'), { 'ne-social-love-accepted': true })
    expect(editionStanding(committed, member)).toBe('true-love')
    expect(committed.rapport).toEqual(previous.rapport)
    expect(editionGroundReadiness(committed, [member])).toEqual({ [member]: { core: true } })
  })

  it('awards rest only on a pinned stay, resumes the paid bridge input on its old archive and expires with social time', async () => {
    const current: EditionRun = { chapter: night.id, release: 'fixture', index: 0, flags: {}, victories: [], sceneAnswers: [0] }
    const previous = { ...start(), socialWatch: 2, runs: { [night.id]: current } }
    const declined = advanceEditionChapter(previous, { ...current, flags: { 'ne-night-actor-0-declined': true } }, make(night.id), night, book.catalog)
    expect(declined.rest).toBeUndefined()
    expect(declined.memories?.['ne-night:declined']).toBeDefined()
    const skippedMorning = advanceEditionChapter(previous, { ...current, flags: { [flag]: true } }, make(night.id), night, book.catalog)
    expect(skippedMorning.rest).toBeUndefined()
    const rested = advanceEditionChapter(previous, { ...current, flags: { [flag]: true }, restCompleted: true }, make(night.id), night, book.catalog)
    expect(rested.restGranted).toEqual([night.id])
    expect(editionGroundReadiness(rested, [member])).toEqual({ [member]: { charge: true } })
    const ground = consumeEditionRest(rested, [member], 'ground')
    expect(ground.rest?.[member]).toEqual({ untilDay: 1, ground: true })

    const sortie: EditionSortie = { title: 'Test sortie', protectedObjective: 'Transport', scope: 'system', placement: 'deployment', watches: 1,
      encounter: { id: 'test-sortie', cost: { fuel: 1, provisions: 1 }, transport: 8, enemy: 15, threats: [
        { section: 'fore', power: 3, fighters: 1 }, { section: 'aft', power: 3, fighters: 1 },
      ],
        calls: { evade: 'Evade', brace: 'Brace', fire: 'Fire', intercept: 'Intercept', strike: 'Strike', reroute: 'Reroute' } } }
    const run: EditionRun = { ...current, chapter: 'ne-capital', bridge: { sortie: 'test-sortie', placement: 'deployment', crew: { pilot: member }, actions: [] } }
    const supported = { ...ground, relationships: { [member]: { trusted: true as const } }, runs: { [run.chapter]: run } }
    const low = { ...supported, cutters: { shared: { commissioned: 0, integrity: 12, fuel: 0, provisions: 0 } } }
    expect(launchEditionBridge(low, run.chapter, 'shared', crew.slice(0, 8), sortie)).toBe(low)
    const launched = launchEditionBridge(supported, run.chapter, 'shared', crew.slice(0, 8), sortie)
    const input = launched.runs[run.chapter]!.bridge!.input!
    expect(commandStart(input).shields).toEqual({ fore: 4, aft: 4 })
    expect(resumeCommand(JSON.parse(JSON.stringify({ ...input, threats: [{ section: 'fore', power: 3, fighters: 2 }] })), [])?.state.shields)
      .toEqual({ fore: 4, aft: 4 })
    expect(launched.rest?.[member]).toEqual({ untilDay: 1, ground: true, bridge: true })
    expect(launched.socialWatch).toBe(supported.socialWatch)
    expect(launchEditionBridge(launched, run.chapter, 'shared', crew.slice(0, 8), sortie)).toBe(launched)
    const capital = { ...bond, id: run.chapter }
    const previousBook = { ...book, catalog: { ...book.catalog, chapters: [capital], sorties: { 'test-sortie': sortie },
      bridgeByChapter: { [run.chapter]: 'test-sortie' } }, story: { ...book.story, chapters: { [run.chapter]: make(run.chapter) } } }
    const nextBook = { ...previousBook, release: { ...previousBook.release, release: 'new-fixture' },
      catalog: { ...previousBook.catalog, sorties: { 'test-sortie': { ...sortie, encounter: { ...sortie.encounter, cost: { fuel: 4, provisions: 4 } } } } } }
    const ordered = { order: 'evade' as const, shields: 0, guns: 0, fighters: 0 }
    const committed = launched.runs[run.chapter]!
    const departing = { ...committed, bridge: issueEditionOrder(committed.bridge!, 0, ordered) }
    const saved = parseEditionProgress(JSON.parse(JSON.stringify({ ...launched, runs: { [run.chapter]: departing } })))!
    const paused = saved.runs[run.chapter]!
    const reopened = await openEditionRun(nextBook, async () => previousBook, paused)
    expect(reopened.release).toBe(previousBook)
    expect(reopened.release.catalog.sorties?.['test-sortie']?.encounter.cost).toEqual({ fuel: 1, provisions: 1 })
    expect(paused.bridge?.input).toEqual(input)
    expect(resumeCommand(paused.bridge!.input!, paused.bridge!.actions)?.state.turn).toBe(1)
    expect(saved.cutters?.shared).toMatchObject({ integrity: 12, fuel: 4, provisions: 5 })
    expect(saved.engineering.absoluteWatch).toBe(launched.engineering.absoluteWatch)
    expect(saved.socialWatch).toBe(supported.socialWatch)
    expect(launchEditionBridge(saved, run.chapter, 'shared', crew.slice(0, 8), sortie)).toBe(saved)
    const finishing = { ...paused, bridge: issueEditionOrder(paused.bridge!, 1, ordered) }
    const settled = settleEditionBridge({ ...saved, runs: { [run.chapter]: finishing } }, reopened.release.catalog, run.chapter)
    expect(settled.clearedApproaches).toEqual(['test-sortie'])
    expect(settled.engineering.absoluteWatch).toBe(saved.engineering.absoluteWatch + 1)
    expect(settled.socialWatch).toBe(saved.socialWatch)
    expect(settleEditionBridge(settled, reopened.release.catalog, run.chapter)).toBe(settled)
    expect(editionGroundReadiness(advanceEditionRelationshipWatch({ ...rested, socialWatch: 5 }), [member]))
      .toEqual({})
  })
})


const dateId = 'ne-date-' + member + '-1'
const accept = dateId + '-ember'
const datePlan: EditionChapterPlan = { ...night, id: dateId, kind: 'date', world: 'port', cast: [member], needs: ['ne-social-romance'],
  date: { seat: member, title: 'A walk by the windows', stage: 'romance', watch: 'free', accept } }
function makeDateChapter(id: string): Chapter {
  const chapter = make(id)
  return { ...chapter, scenes: [{ ...chapter.scenes[0]!, steps: [
    { kind: 'line', speaker: member, text: 'Would you like to stay for the evening?' },
    { kind: 'choice', options: [
      { text: 'Stay', then: [{ kind: 'flag', flag: id + '-ember', set: true }, { kind: 'narrate', text: 'Morning reaches the windows.' }] },
      { text: 'Another time', then: [{ kind: 'line', speaker: member, text: 'Of course. I will see you tomorrow.' }] },
    ] },
  ] }] }
}
const dateChapter = makeDateChapter(dateId)
const alternateId = 'ne-date-' + member + '-2'
const alternate: EditionChapterPlan = { ...datePlan, id: alternateId, date: { ...datePlan.date!, watch: 'shore', accept: alternateId + '-ember' } }
const groundPlan: EditionChapterPlan = { ...night, id: 'ne-test-ground', kind: 'strike', act: 'I', party: 1, flags: [], cast: crew.slice(0, 5).map(seat => seat.id) }
const mission: Mission = { id: 'test-ground', place: 'dock', objective: { kind: 'hold' }, brief: 'Hold the dock.',
  enemies: [], fixedSquad: null, side: [] }
const sortie: EditionSortie = { title: 'Test approach', protectedObjective: 'Craft', scope: 'system', placement: 'entry', watches: 1,
  encounter: {
    id: 'test-approach', cost: { fuel: 1, provisions: 1 }, transport: 8, enemy: 15, threats: [{ section: 'fore', power: 9, fighters: 8 }],
    calls: { evade: 'Evade', brace: 'Brace', fire: 'Fire', intercept: 'Intercept', strike: 'Strike', reroute: 'Reroute' },
  } }
const bridgePlan: EditionChapterPlan = { ...groundPlan, id: 'ne-test-bridge', kind: 'capital-op', act: 'II' }
const socialBook: LoadedEdition = {
  ...book, release: { ...book.release, release: 'fixture-calendar' }, catalog: {
    ...book.catalog, chapters: [...book.catalog.chapters, datePlan, alternate, groundPlan, bridgePlan], scenarios: {}, enemies: [],
    sorties: { [sortie.encounter.id]: sortie }, bridgeByChapter: { [bridgePlan.id]: sortie.encounter.id },
    social: { schemaVersion: 1, perks: {}, expandedSeats: [] },
  },
  story: { ...book.story, chapters: { ...book.story.chapters, [dateId]: dateChapter, [alternate.id]: makeDateChapter(alternate.id),
    [groundPlan.id]: { ...make(groundPlan.id), missions: [mission] }, [bridgePlan.id]: make(bridgePlan.id) } },
}
it('shows boarded partners and the authored date venue in Calendar and the relationship book', () => {
  const unboarded = { ...crew[1]!, id: 'actor-ashore', name: 'Officer Ashore' }
  const ashore: EditionChapterPlan = { ...datePlan, id: 'ne-date-actor-ashore-1', member: unboarded.id,
    date: { ...datePlan.date!, seat: unboarded.id, title: 'A visit ashore' } }
  const second: EditionChapterPlan = { ...datePlan, id: 'ne-date-actor-1-1', member: crew[1]!.id,
    date: { ...datePlan.date!, seat: crew[1]!.id, title: 'A walk with another officer' } }
  const loaded: LoadedEdition = { ...socialBook, catalog: { ...socialBook.catalog,
    parties: [...socialBook.catalog.parties, { ...socialBook.catalog.parties[0]!, number: 3, pair: 'other-pair', seats: [unboarded] }],
    chapters: [ashore, second, ...socialBook.catalog.chapters],
  }, story: { ...socialBook.story, chapters: { ...socialBook.story.chapters, [ashore.id]: make(ashore.id), [second.id]: make(second.id),
    [dateId]: { ...dateChapter, scenes: [{ ...dateChapter.scenes[0]!, place: 'harbor-market' }] },
  } } }
  const progress = { ...datesAt(), socialWatch: 0, captain: { name: 'Ione', pronouns: 'she' as const } }
  const actions = { open: () => {}, book: () => {}, converse: () => {} }
  const calendar = renderToStaticMarkup(createElement(EditionCalendar, { loaded, progress, ...actions,
    advance: () => {}, cancel: () => {}, discard: () => {} }))
  expect(calendar).toContain('Date partner')
  expect(calendar).toContain('A walk with another officer')
  expect(calendar).not.toContain('A visit ashore')
  expect(calendar).not.toContain('Officer Ashore')
  const heroine = renderToStaticMarkup(createElement(EditionRelationshipBook, { loaded, progress,
    seat: member, busy: false, replay: () => {}, ...actions }))
  for (const view of [calendar, heroine]) {
    expect(view).toContain('Harbor Market · Port')
    expect(view).toContain('Dates start during a Free watch.')
    expect(view).toContain('Book a Free watch')
  }
})

const datesAt = () => ({ ...start(), relationships: { [member]: { romance: true as const } } })
const reload = (progress: EditionProgress) => parseEditionProgress(JSON.parse(JSON.stringify(progress)))!

function openBookedDate(progress: EditionProgress, plan = datePlan) {
  const run = beginEditionChapter(socialBook, progress, plan)!
  return editionAcceptRun(progress, run, plan, socialBook.catalog)
}

async function playDate(choice: number, recorded?: number[], chapter = dateChapter) {
  const answers: number[] = []
  const flags: Record<string, boolean> = {}
  const branch = chapter.scenes[0]!.steps[1]!
  const morning = branch.kind === 'choice' ? branch.options[0]!.then[1] : undefined
  let sawMorning = false
  await playScene(chapter.scenes[0]!, {
    line: async () => { answers.push(0) }, emote: async () => {}, wait: async () => {},
    choose: async () => {
      const answer = recorded?.[answers.length] ?? choice
      answers.push(answer)
      return answer
    },
    call: async () => 0, battle: async () => {},
    effect: step => { if (step.kind === 'flag') flags[step.flag] = step.set },
    afterStep: step => { if (step === morning) sawMorning = true },
  }, { pack: socialBook.story, squad: [], skipping: () => false, stopSkipping: () => {} })
  return { answers, flags, sawMorning }
}

async function completeDate(progress: EditionProgress, choice: number) {
  const current = progress.runs[dateId]!
  const played = await playDate(choice, current.sceneAnswers)
  expect(played.sawMorning).toBe(choice === 0)
  const answered = recordEditionSceneAnswers(progress, current, played.answers)
  return advanceEditionChapter(answered, { ...answered.runs[dateId]!, flags: played.flags }, dateChapter, datePlan, socialBook.catalog)
}

const dailyBook: LoadedEdition = { ...socialBook, catalog: { ...socialBook.catalog,
  social: { ...socialBook.catalog.social!, dailyDates: [dateId, alternate.id] },
} }

describe('approved same-day shore leave', () => {
  const watch = 21
  const lateVisit = { 'later-visit': 29 }
  const captain = { name: 'Ione', pronouns: 'she' } as const
  const assigned = () => {
    const base = datesAt()
    return { ...base, captain, socialWatch: watch, freeWatch: { watch: 19, used: 1 }, appointments: lateVisit,
      engineering: { ...base.engineering, absoluteWatch: 7, duties: { reactor: member } } }
  }
  const instance = '00000000-0000-4000-8000-000000000009'

  it('uses the signed daily binding, native port, staffed duty and independent Night capacity', () => {
    const progress = assigned()
    expect(editionPickedDateBlock(socialBook, progress, alternate.id, alternate.world)).toBe('Dates start during a Free watch.')
    expect(editionPickedDateBlock(dailyBook, progress, dateId, datePlan.world)).toBe('Dates start during a Free watch.')
    expect(editionPickedDateBlock(dailyBook, { ...progress, socialWatch: watch + 1 }, dateId, datePlan.world))
      .toBe('This heroine is assigned during Free watch.')
    expect(editionPickedDateBlock(dailyBook, progress, alternate.id, alternate.world)).toBe('')
    expect(editionVisitSlots(progress, dailyBook.catalog, alternate)).toEqual([watch])
    expect(editionPickedDateBlock(dailyBook, { ...progress, anchor: 'another-port' }, alternate.id, alternate.world)).toBe('Available at another port.')
    const staffed = { ...progress, engineering: { ...progress.engineering, autoStaff: false } }
    expect(editionPickedDateBlock(dailyBook, staffed, alternate.id, alternate.world)).toBe('Her duty needs cover before shore leave.')
    for (const busy of [
      { ...progress, shoreWatch: watch },
      { ...progress, night: { watch: watch + 2, used: 1, contacts: ['different-actor'] } },
      { ...progress, appointments: { ...lateVisit, 'another-night': watch + 2 } },
    ]) {
      expect(editionPickedDateBlock(dailyBook, busy, alternate.id, alternate.world)).toBe('This shore release or Night is booked.')
      expect(editionScheduleVisit(busy, dailyBook, alternate, watch)).toBe(busy)
    }
    const covered = { ...progress, engineering: { ...progress.engineering, duties: {} } }
    expect(editionPickedDateBlock(dailyBook, covered, alternate.id, alternate.world)).toBe('Dates start during a Free watch.')
  })

  it('shows the same shore booking on Calendar and Heroines, and cancellation releases its own holds', () => {
    const progress = assigned()
    const actions = { open: () => {}, book: () => {}, converse: () => {} }
    const calendar = renderToStaticMarkup(createElement(EditionCalendar, { loaded: dailyBook, progress, ...actions,
      advance: () => {}, cancel: () => {}, discard: () => {} }))
    const heroine = renderToStaticMarkup(createElement(EditionRelationshipBook, { loaded: dailyBook, progress,
      seat: member, busy: false, replay: () => {}, ...actions }))
    for (const view of [calendar, heroine]) expect(view).toContain('Book shore leave')
    const booked = reload(editionScheduleVisit(progress, dailyBook, alternate, watch))
    expect(booked.appointments).toEqual({ ...lateVisit, [alternate.id]: watch })
    expect(editionReservedWatch(booked, watch)).toBe(true)
    expect(editionReservedWatch(booked, watch + 1)).toBe(false)
    expect(editionReservedWatch(booked, watch + 2)).toBe(true)
    expect(editionReservedWatch(booked, 29)).toBe(true)
    expect(editionScheduleVisit(booked, dailyBook, alternate, watch)).toBe(booked)
    const cancelled = editionCancelVisit(booked, alternate.id)
    expect(cancelled.appointments).toEqual(lateVisit)
    expect(editionReservedWatch(cancelled, watch + 2)).toBe(false)
    expect(editionCancelVisit(cancelled, alternate.id)).toBe(cancelled)
  })

  it.each([false, true])('reopens the exact shore date and settles once with Stay %s', async stayed => {
    const progress = assigned()
    const chapter = dailyBook.story.chapters[alternate.id]!
    const booked = editionScheduleVisit(progress, dailyBook, alternate, watch)
    const opened = stayed ? startEditionPickedDate(dailyBook, booked, alternate.id, alternate.world, instance) :
      editionAcceptRun(booked, beginEditionChapter(dailyBook, booked, alternate)!, alternate, dailyBook.catalog)
    expect(opened.runs[alternate.id]).toMatchObject({ dateWatch: watch, shoreDate: true })
    expect(opened.appointments).toEqual(lateVisit)
    expect(opened.freeWatch).toEqual(progress.freeWatch)
    expect(opened.shoreWatch).toBe(watch)
    expect(opened.night).toMatchObject({ watch: watch + 2, dateInstance: stayed ? instance : alternate.id + ':booked:' + watch })
    const paused = reload(recordEditionSceneAnswers(opened, opened.runs[alternate.id]!, [0]))
    const successor = { ...dailyBook, release: { ...dailyBook.release, release: 'fixture-after-shore' } }
    expect((await openEditionRun(successor, async () => dailyBook, paused.runs[alternate.id]!)).release).toBe(dailyBook)
    expect(beginEditionChapter(successor, { ...paused, anchor: 'another-port' }, alternate)).toBe(paused.runs[alternate.id])
    const played = await playDate(stayed ? 0 : 1, paused.runs[alternate.id]!.sceneAnswers, chapter)
    expect(played.sawMorning).toBe(stayed)
    const answered = recordEditionSceneAnswers(paused, paused.runs[alternate.id]!, played.answers)
    const done = { ...answered.runs[alternate.id]!, flags: played.flags }
    const settle = (state: EditionProgress) => advanceEditionChapter(state, done, chapter, alternate, dailyBook.catalog)
    const settled = reload(settle(answered))
    expect(settled.dateReceipts?.[member]).toMatchObject({ watch, week: 1, outcome: stayed ? alternate.date!.accept : 'declined' })
    expect(settled.night).toEqual(stayed ? opened.night : undefined)
    expect(editionMorale(settled, member)).toBe(stayed ? 100 : 0)
    expect(settled.engineering).toEqual(progress.engineering)
    expect(settled.socialWatch).toBe(watch)
    expect(settled.appointments).toEqual(lateVisit)
    expect(settle(settled)).toBe(settled)
    if (!stayed) {
      const unrelated = { watch: watch + 2, used: 1, contacts: ['different-actor'] }
      expect(settle({ ...answered, night: unrelated }).night).toEqual(unrelated)
    }
    const memory = settled.memories![alternate.id + ':' + (stayed ? instance : 'booked:' + watch)]!
    expect(await openEditionMemory(successor, async () => dailyBook, memory)).toBe(dailyBook)
    expect(await playDate(stayed ? 1 : 0, decodeEditionAnswers(memory.scenes[0]!), chapter)).toEqual(played)
    expect(startEditionPickedDate(dailyBook, settled, alternate.id, alternate.world, instance)).toBe(settled)
  })
})

it('keeps discovery distinct from accepted relationship milestones and requires trust on the approved courtship path', () => {
  const progress = reload({ ...start(), captain: { name: 'Ione', pronouns: 'she' } })
  const beforeContact = { ...progress, completed: ['ne-aboard'] }
  expect(canonicalEditionRelationshipLabel(beforeContact, dailyBook, member, false)).toBe('Relationship')
  expect(canonicalEditionRelationshipLabel(beforeContact, dailyBook, member, true)).toBe('Met')
  expect(canonicalEditionRelationshipLabel(progress, dailyBook, member, true)).toBe('Friend')
  const romance = activities.find(row => row.kind === 'romance')!
  expect(editionActivityBlock(progress, dailyBook, member, romance)).toBe('Reach Trusted first.')
  expect(editionActivityBlock(progress, socialBook, member, romance)).toBe('')
  for (const [claims, label] of [
    [{ trusted: true }, 'Trusted'], [{ romance: true }, 'Dating'], [{ 'true-love': true }, 'True Love'],
  ] as const) {
    const imported = reload({ ...progress, relationships: { [member]: claims } })
    expect(imported.relationships?.[member]).toEqual(claims)
    expect(canonicalEditionRelationshipLabel(imported, dailyBook, member, true)).toBe(label)
  }
})

it('serves a date on seven eligible days and across rollover, with one outcome per day and unchanged Operations', async () => {
  const first = { ...datesAt(), captain: { name: 'Ione', pronouns: 'she' } as const, appointments: { 'ne-other-night': 29 } }
  let progress = first
  for (const [index, watch] of [1, 4, 7, 10, 13, 16, 19, 22].entries()) {
    while (progress.socialWatch! < watch) progress = advanceEditionRelationshipWatch(progress) as typeof first
    expect(editionVisitSlots(progress, dailyBook.catalog, datePlan)[0]).toBe(watch)
    expect(editionPickedDateBlock(dailyBook, progress, dateId, datePlan.world)).toBe('')
    const choice = index % 2
    const scheduled = editionScheduleVisit(progress, dailyBook, datePlan, watch)
    const instance = '00000000-0000-4000-8000-' + String(watch).padStart(12, '0')
    const launched = choice
      ? startEditionPickedDate(dailyBook, progress, dateId, datePlan.world, instance)
      : editionAcceptRun(scheduled, beginEditionChapter(dailyBook, scheduled, datePlan)!, datePlan, dailyBook.catalog)
    const paused = reload(recordEditionSceneAnswers(launched, launched.runs[dateId]!, [0, choice]))
    expect((await openEditionRun(dailyBook, async () => { throw new Error('Unexpected archive') }, paused.runs[dateId]!)).release).toBe(dailyBook)
    const settled = reload(await completeDate(paused, choice))
    expect(await completeDate(paused, choice)).toEqual(settled)
    expect(advanceEditionChapter(settled, paused.runs[dateId]!, dateChapter, datePlan, dailyBook.catalog)).toBe(settled)
    expect(settled.dateReceipts?.[member]).toMatchObject({ watch, week: Math.floor(watch / 21), outcome: choice ? 'declined' : accept })
    expect(editionPickedDateBlock(dailyBook, settled, alternate.id, alternate.world)).toBe('This heroine has a date today.')
    expect(editionMorale(settled, member)).toBe(100)
    expect(settled.engineering).toEqual(first.engineering)
    expect(settled.appointments).toEqual(first.appointments)
    expect(settled.socialWatch).toBe(watch)
    progress = settled as typeof first
  }
  expect(Object.keys(progress.memories ?? {})).toHaveLength(8)
  expect(editionPickedDateBlock(socialBook, { ...progress, socialWatch: 25 }, dateId, datePlan.world)).toBe('This heroine has a date this week.')
})

it('keeps accepted bookings, consumed watches and older date receipts under the appropriate quota', async () => {
  const progress = { ...datesAt(), captain: { name: 'Ione', pronouns: 'she' } as const }
  const later = editionScheduleVisit(progress, dailyBook, datePlan, 4)
  expect(editionPickedDateBlock(dailyBook, later, dateId, datePlan.world)).toBe('')
  const opened = startEditionPickedDate(dailyBook, later, dateId, datePlan.world, '00000000-0000-4000-8000-000000000001')
  expect(opened.appointments?.[dateId]).toBe(4)
  const held = { ...progress, appointments: { 'ne-other-night': 2 } }
  expect(editionPickedDateBlock(dailyBook, held, dateId, datePlan.world)).toBe('This Free watch or Night is booked.')
  expect(editionVisitSlots(held, dailyBook.catalog, datePlan)[0]).toBe(4)
  const receipt = { chapter: dateId, release: socialBook.release.release, week: 0, outcome: 'declined' }
  const legacy = reload({ ...progress, socialWatch: 4, dateReceipts: { [member]: receipt } })
  expect(editionPickedDateBlock(dailyBook, legacy, dateId, datePlan.world)).toBe('An earlier date holds this week.')
  const recovered = reload({ ...legacy, memories: { [dateId + ':booked:1']: { ...receipt, scenes: ['01'] } } })
  expect(editionPickedDateBlock(dailyBook, recovered, dateId, datePlan.world)).toBe('')
  expect(editionPickedDateBlock(dailyBook, { ...recovered, socialWatch: 1 }, dateId, datePlan.world)).toBe('This heroine has a date today.')

  const profile = { partyRevision: 1, canonRevision: 2 }
  const parent: LoadedEdition = { ...socialBook, manifestSha256: 'a'.repeat(64), catalog: { ...socialBook.catalog, ...profile } }
  const prior = pinEditionBook(parent, recovered)
  const successor: LoadedEdition = { ...dailyBook, manifestSha256: 'b'.repeat(64), release: { ...dailyBook.release,
    release: 'invented-daily-successor', continuity: { profile, prior: prior.book! } } }
  const archive = await openEditionProfile(successor, async () => parent, prior.book)
  const pending = { ...prior, appointments: { [dateId]: 7 } }
  let backups = 0
  const backup = () => { backups++ }
  expect(reconcileEditionBook(archive, pending, true, backup)).toBe(pending)
  const adopted = reconcileEditionBook(archive, prior, true, backup)
  expect(backups).toBe(1)
  expect(adopted.book?.release).toBe(successor.release.release)
  expect(adopted.memories).toEqual(prior.memories)
  expect(editionPickedDateBlock(successor, adopted, dateId, datePlan.world)).toBe('')
})

describe('UC43 fixture date and readiness flow', () => {
  it('shares eligibility across booking, launch and reopen, and keeps a declined branch in the old book', async () => {
    const initial = datesAt()
    expect(initial.completed).not.toContain(datePlan.needs[0])
    expect(initial.relationships[member]?.romance).toBe(true)
    expect(editionVisitBlock(start(), socialBook.catalog, datePlan, true)).toMatch(/after Romance/)
    expect(editionVisitBlock({ ...initial, anchor: 'another-port' }, socialBook.catalog, alternate, true)).toMatch(/another port/)
    const occupied = { ...initial, appointments: { 'ne-other-night': 2 } }
    expect(editionVisitSlots(occupied, socialBook.catalog, datePlan)[0]).toBe(4)
    expect(editionScheduleVisit(occupied, socialBook, datePlan, 1)).toBe(occupied)
    const booked = editionScheduleVisit(initial, socialBook, datePlan, 1)
    expect(booked.appointments).toEqual({ [dateId]: 1 })
    expect(editionScheduleVisit(booked, socialBook, alternate, 4)).toBe(booked)
    expect(editionReservedWatch(booked, 2)).toBe(true)
    expect(editionActivityBlock(booked, socialBook, member, activities[1]!)).toBe('This watch is booked.')
    const ground = prepareEditionGround(socialBook.catalog, groundPlan, mission, initial, {
      release: socialBook.release.release, chapter: groundPlan.id, index: 0, flags: {}, victories: [],
    })
    const deployed = { ...booked, runs: { [groundPlan.id]: ground } }
    const absent = commitEditionGround(deployed, socialBook.catalog, groundPlan, mission)
    expect(editionVisitBlock(absent, socialBook.catalog, datePlan, true)).toMatch(/deployed/)
    expect(editionVisitBlock(absent, socialBook.catalog, datePlan)).toMatch(/deployed/)
    expect(beginEditionChapter(socialBook, absent, datePlan)).toBeUndefined()

    const opened = openBookedDate(booked)
    expect(opened.freeWatch).toEqual({ watch: 1, used: 2 })
    expect(opened.night).toEqual({ watch: 2, used: 2, contacts: [] })
    const active = opened.runs[dateId]!
    const paused = reload(recordEditionSceneAnswers(opened, active, [0, 1]))
    const successor = { ...socialBook, release: { ...socialBook.release, release: 'fixture-newer' } }
    const pinned = await openEditionRun(successor, async () => socialBook, paused.runs[dateId]!)
    expect(pinned.release).toBe(socialBook)
    expect(beginEditionChapter(successor, { ...paused, anchor: 'another-port' }, datePlan)).toBe(paused.runs[dateId])
    const declined = await completeDate(paused, 1)
    expect(declined.dateReceipts?.[member]).toMatchObject({ outcome: 'declined', week: 0, release: socialBook.release.release })
    expect(declined.morale).toBeUndefined()
    expect(declined.night).toBeUndefined()
    expect(declined.freeWatch?.used).toBe(2)
    expect(declined.engineering).toEqual(initial.engineering)
    const memory = declined.memories![dateId + ':declined']!
    expect(await openEditionMemory(successor, async () => socialBook, memory)).toBe(socialBook)
    const declineAnswers = decodeEditionAnswers(memory.scenes[0]!)
    expect(declineAnswers).toEqual([0, 1, 0])
    expect(await playDate(0, declineAnswers)).toEqual({ answers: declineAnswers, flags: {}, sawMorning: false })
    expect(editionMorale(declined, member)).toBe(0)
    expect(advanceEditionChapter(declined, paused.runs[dateId]!, dateChapter, datePlan, socialBook.catalog)).toBe(declined)
    expect(editionScheduleVisit(declined, socialBook, datePlan, 4)).toBe(declined)
    const nextWeek = { ...declined, socialWatch: 22 }
    expect(editionScheduleVisit(nextWeek, socialBook, datePlan, 22).appointments?.[dateId]).toBe(22)
  })

  it('freezes the one qualifying Morale spend across ground and bridge while the Captain’s schedule stays put', async () => {
    const initial = datesAt()
    const booked = editionScheduleVisit(initial, socialBook, datePlan, 1)
    const opened = openBookedDate(booked)
    const paused = reload(recordEditionSceneAnswers(opened, opened.runs[dateId]!, [0, 0]))
    expect(editionMorale(paused, member)).toBe(0)
    const stayed = await completeDate(paused, 0)
    const memory = stayed.memories![dateId]!
    const successorForMemory = { ...socialBook, release: { ...socialBook.release, release: 'fixture-memory-successor' } }
    expect(await openEditionMemory(successorForMemory, async () => socialBook, memory)).toBe(socialBook)
    const stayedAnswers = decodeEditionAnswers(memory.scenes[0]!)
    expect(await playDate(1, stayedAnswers)).toEqual({ answers: stayedAnswers, flags: { [accept]: true }, sawMorning: true })
    expect(advanceEditionChapter(stayed, paused.runs[dateId]!, dateChapter, datePlan, socialBook.catalog)).toBe(stayed)
    expect(editionMorale(stayed, member)).toBe(100)
    expect(stayed.dateReceipts?.[member]?.outcome).toBe(accept)
    expect(stayed.rest).toBeUndefined()
    expect(stayed.socialWatch).toBe(1)
    const initialGround = prepareEditionGround(socialBook.catalog, groundPlan, mission, stayed, {
      release: socialBook.release.release, chapter: groundPlan.id, index: 0, flags: {}, victories: [],
    })
    expect(initialGround.battle?.input.units[0]?.initialCharge).toBe(3)
    expect(initialGround.battle?.input.units[1]?.initialCharge).toBeUndefined()
    const ground = commitEditionGround({ ...stayed, runs: { [groundPlan.id]: initialGround } }, socialBook.catalog, groundPlan, mission)
    expect(editionMorale(ground, member)).toBe(75)
    expect(ground.runs[groundPlan.id]?.battle?.readiness?.[member]?.morale).toEqual({ before: 100, spent: 25, tier: 'romance', charge: 2 })
    const pausedGround = reload(ground)
    const reusable = retryEditionGround(pausedGround.runs[groundPlan.id]!)
    const retried = commitEditionGround({ ...pausedGround, runs: { [groundPlan.id]: reusable } }, socialBook.catalog, groundPlan, mission)
    expect(retried.runs[groundPlan.id]?.battle?.input).toEqual(pausedGround.runs[groundPlan.id]?.battle?.input)
    expect(editionMorale(retried, member)).toBe(75)
    expect(retried.engineering.absoluteWatch).toBe(initial.engineering.absoluteWatch)
    const successor = { ...socialBook, release: { ...socialBook.release, release: 'fixture-next' } }
    expect((await openEditionRun(successor, async () => socialBook, retried.runs[groundPlan.id]!)).release).toBe(socialBook)

    const bridge: EditionRun = { release: socialBook.release.release, chapter: bridgePlan.id, index: 0, flags: {}, victories: [],
      bridge: { sortie: sortie.encounter.id, placement: 'entry', crew: { pilot: member, shields: crew[1]!.id,
        gunnery: crew[4]!.id, engineering: crew[6]!.id }, actions: [] } }
    const passenger = crew[7]!.id
    const onBridge = { ...retried, morale: { ...retried.morale, [passenger]: 100 }, runs: { [bridgePlan.id]: bridge } }
    const stationSeats = crew.slice(0, 8)
    const ineligible = { ...onBridge, morale: { [member]: 24, [passenger]: 100 } }
    expect(editionBridgeReadiness(ineligible, stationSeats, bridge.bridge!.crew, true)).toEqual({})
    const noBonus = launchEditionBridge(ineligible, bridgePlan.id, 'shared', stationSeats, sortie, true)
    expect(noBonus.runs[bridgePlan.id]?.bridge?.input?.openingShields).toBeUndefined()
    const launched = launchEditionBridge(onBridge, bridgePlan.id, 'shared', stationSeats, sortie, true)
    const active = launched.runs[bridgePlan.id]!
    const failed = issueEditionOrder(active.bridge!, 0, { order: 'evade', shields: 0, guns: 0, fighters: 0 })
    const paid = reload({ ...launched, runs: { [bridgePlan.id]: { ...active, bridge: failed } } })
    expect(editionMorale(paid, member)).toBe(50)
    expect(editionMorale(paid, passenger)).toBe(100)
    expect(active.bridge?.input?.openingShields).toEqual({ fore: 1 })
    expect(paid.cutters?.shared).toMatchObject({ fuel: 4, provisions: 5 })
    expect((await openEditionRun(successor, async () => socialBook, paid.runs[bridgePlan.id]!)).release).toBe(socialBook)
    const again = retryEditionBridge(paid.runs[bridgePlan.id]!.bridge!)
    expect(again.actions).toEqual([])
    expect(again.input).toEqual(active.bridge?.input)
    const won = issueEditionOrder(again, 0, { order: 'intercept', shields: 0, guns: 0, fighters: 3 })
    const settled = settleEditionBridge({ ...paid, runs: { [bridgePlan.id]: { ...active, bridge: won } } }, socialBook.catalog, bridgePlan.id)
    expect(settled.clearedApproaches).toEqual([sortie.encounter.id])
    expect(settled.engineering.absoluteWatch).toBe(initial.engineering.absoluteWatch + 1)
    expect(settleEditionBridge(settled, socialBook.catalog, bridgePlan.id)).toBe(settled)
    expect(settled.morale).toEqual(paid.morale)
    expect(settled.socialWatch).toBe(initial.socialWatch)
    expect(settled.night).toEqual(stayed.night)
    const tomorrow = advanceEditionRelationshipWatch(settled)
    expect(tomorrow.engineering).toBe(settled.engineering)
    expect(tomorrow.cutters).toBe(settled.cutters)
    expect(advanceEditionStation(tomorrow, socialBook.catalog).socialWatch).toBe(tomorrow.socialWatch)
  })

  it('uses the old stay once per lane and earns only Morale from an approved new morning', () => {
    const before = { ...datesAt(), morale: { [member]: 70 }, rest: { [member]: { untilDay: 1 } } }
    expect(editionGroundReadiness(before, [member], true)[member]).toEqual({ charge: true })
    expect(editionBridgeReadiness(before, crew.slice(0, 8), { pilot: member }, true).morale).toBeUndefined()
    const run: EditionRun = { chapter: night.id, release: socialBook.release.release, index: 0, flags: { [flag]: true }, victories: [], restCompleted: true }
    const state = { ...before, runs: { [night.id]: run } }
    const morning = advanceEditionChapter(state, run, make(night.id), night, socialBook.catalog)
    expect(editionMorale(morning, member)).toBe(100)
    expect(morning.rest).toBe(before.rest)
    expect(morning.restGranted).toEqual([night.id])
    expect(advanceEditionChapter(morning, run, make(night.id), night, socialBook.catalog)).toBe(morning)
    const spent = consumeEditionRest(morning, [member], 'ground')
    expect(editionGroundReadiness(spent, [member], true)[member]?.morale).toBeDefined()
  })
})

it('keeps an assigned crew member deployed through a paid retry, while preview crew remain available', () => {
  const state = { ...start(), socialWatch: 2 }
  const run = prepareEditionGround(socialBook.catalog, groundPlan, mission, state, {
    release: socialBook.release.release, chapter: groundPlan.id, index: 0, flags: {}, victories: [],
  })
  const preview = { ...state, runs: { [groundPlan.id]: run } }
  expect(editionVisitContacts(preview, book.catalog)(member)).toBe('')
  expect(editionVisitBlock(preview, book.catalog, night)).toBe('')
  const paid = commitEditionGround(preview, socialBook.catalog, groundPlan, mission)
  const retry = reload({ ...paid, runs: { [groundPlan.id]: retryEditionGround(paid.runs[groundPlan.id]!) } })
  expect(editionVisitBlock(retry, book.catalog, night)).toMatch(/deployed/)
  expect(editionActivityBlock(retry, book, member, activities[0]!)).toMatch(/deployed/)
  expect(editionCrewAtStation(retry, book.catalog).some(row => row.seat.id === member)).toBe(false)
  const home = { ...retry, runs: {} }
  expect(editionVisitBlock(home, book.catalog, night)).toBe('')
  expect(editionActivityBlock(home, book, member, activities[0]!)).toBe('')
})

it('offers a paused ground operation across act and system filters', () => {
  const plan: EditionChapterPlan = { ...groundPlan, act: 'III', kind: 'reach', pair: 'fixture-pair' }
  const state = start()
  const run = prepareEditionGround(socialBook.catalog, groundPlan, mission, state, {
    release: socialBook.release.release, chapter: plan.id, index: 0, flags: {}, victories: [],
  })
  const view = renderToStaticMarkup(createElement(EditionOperations, {
    loaded: { ...socialBook, catalog: { ...socialBook.catalog, chapters: [plan] } },
    progress: { ...state, runs: { [plan.id]: run } }, busy: false, notice: '',
    open: () => {}, goHome: () => {}, commission: () => {}, advance: () => {}, transfer: () => {}, bookVisit: () => {},
    region: 'other-system', changeRegion: () => {}, act: 'II', changeAct: () => {}, fleet: false, changeFleet: () => {}, update: () => {},
  }))
  expect(view).toContain('aria-label="Paused operations"')
  expect(view).toMatch(/Resume Expedition Landing.*Ground/)
})

it('keeps each booked Canon date on its saved release and shows its partner and outcome in the Journal', async () => {
  const initial = { ...datesAt(), captain: { name: 'Ione', pronouns: 'she' as const },
    appointments: { 'ne-other-night': 5 } }
  const booked = editionScheduleVisit(initial, socialBook, datePlan, 1)
  const first = await completeDate(openBookedDate(booked), 0)
  const firstKey = Object.keys(first.memories ?? {})[0]!
  const oldMemory = first.memories![firstKey]!
  const successor = { ...socialBook, release: { ...socialBook.release, release: 'fixture-successor' } }
  const nextWeek = { ...reload(first), socialWatch: 22 }
  const newBooking = editionScheduleVisit(nextWeek, successor, datePlan, 22)
  const nextRun = beginEditionChapter(successor, newBooking, datePlan)!
  const second = reload(await completeDate(editionAcceptRun(newBooking, nextRun, datePlan, successor.catalog), 0))
  expect(Object.keys(second.memories ?? {})).toHaveLength(2)
  expect(second.memories?.[firstKey]).toEqual(oldMemory)
  expect(second.memories?.[firstKey]).toMatchObject({ release: socialBook.release.release, title: datePlan.date?.title, participants: [member] })
  expect(await openEditionMemory(successor, async () => socialBook, second.memories![firstKey]!)).toBe(socialBook)
  expect(second.dateReceipts?.[member]).toMatchObject({ release: successor.release.release, week: 1 })
  expect(second.appointments).toEqual(initial.appointments)
  expect(second.engineering).toEqual(initial.engineering)

  // Older date memories lacked a title and participants.
  const { chapter, release, scenes, outcome } = oldMemory
  const legacy = { ...first, memories: { [dateId]: { chapter, release, scenes, outcome } } }
  expect(canonicalJournal(socialBook, legacy, 'memories')).toEqual([
    { key: dateId, title: datePlan.date?.title, detail: crew[0]!.name + ' · Stayed' },
  ])
})

it('keeps a legacy UC43 replay through later booked stay and Goodnight receipts', async () => {
  const initial = { ...datesAt(), captain: { name: 'Ione', pronouns: 'she' as const }, appointments: { 'ne-other-night': 26 } }
  const source = await playDate(1)
  const original = { chapter: dateId, release: socialBook.release.release, scenes: ['010'], outcome: 'declined', declined: true as const }
  const legacy = reload({ ...initial, socialWatch: 22,
    dateReceipts: { [member]: { chapter: dateId, release: original.release, outcome: original.outcome, week: 0 } },
    memories: { [dateId + ':declined']: original } })
  const successor = { ...socialBook, release: { ...socialBook.release, release: 'fixture-adopted-book' } }
  const presentation = { sha256: 'a'.repeat(64), bytes: 240 }
  async function launch(progress: EditionProgress, week: number, choice: number) {
    const booked = editionScheduleVisit(progress, successor, datePlan, week * 21 + 1)
    const run = { ...beginEditionChapter(successor, booked, datePlan)!, bookedDateArt: choice === 0 ? presentation : null }
    const started = editionAcceptRun(booked, run, datePlan, successor.catalog)
    const paused = reload(recordEditionSceneAnswers(started, started.runs[dateId]!, [0, choice]))
    expect(paused.runs[dateId]?.bookedDateArt).toEqual(run.bookedDateArt)
    const result = reload(await completeDate(paused, choice))
    expect(advanceEditionChapter(result, paused.runs[dateId]!, dateChapter, datePlan, successor.catalog)).toBe(result)
    return result
  }
  const stayed = await launch(legacy, 1, 0)
  const finished = await launch({ ...stayed, socialWatch: 43 }, 2, 1)
  const memories = finished.memories!
  expect(Object.keys(memories)).toEqual([dateId + ':declined', dateId + ':booked:22', dateId + ':booked:43'])
  expect(memories[dateId + ':declined']).toEqual(original)
  expect(memories[dateId + ':booked:22']).toMatchObject({ outcome: accept, release: 'fixture-adopted-book', art: presentation })
  expect(memories[dateId + ':booked:43']).toMatchObject({ outcome: 'declined', release: 'fixture-adopted-book', art: null })
  expect(finished.dateReceipts?.[member]).toMatchObject({ week: 2, outcome: 'declined' })
  expect(finished.engineering).toEqual(initial.engineering)
  expect(finished.appointments).toEqual(initial.appointments)
  expect(await openEditionMemory(successor, async () => socialBook, memories[dateId + ':declined']!)).toBe(socialBook)
  expect(await openEditionMemory(successor, async () => { throw new Error('Wrong archive') }, memories[dateId + ':booked:22']!)).toBe(successor)
  const beforeReplay = JSON.stringify(finished)
  const journal = canonicalJournal(successor, finished, 'memories')
  expect(journal.map(row => row.detail)).toEqual([crew[0]!.name + ' · Declined', crew[0]!.name + ' · Stayed', crew[0]!.name + ' · Declined'])
  expect(await playDate(0, decodeEditionAnswers(memories[dateId + ':declined']!.scenes[0]!))).toEqual(source)
  expect(JSON.stringify(finished)).toBe(beforeReplay)
})

it('lists paused visits before the date catalogue and distinguishes a reserved Night', () => {
  const progress = openBookedDate(editionScheduleVisit(datesAt(), socialBook, datePlan, 1))
  const render = (progress: EditionProgress) => renderToStaticMarkup(createElement(EditionCalendar, {
    loaded: socialBook, progress, advance: () => {}, cancel: () => {}, book: () => {}, open: () => {}, converse: () => {}, discard: () => {},
  }))
  const paused = render(progress)
  expect(paused).toContain('Resume date')
  expect(paused).toContain('This Free watch is held by a paused date.')
  expect(render({ ...progress, socialWatch: 2 })).toContain('Tonight is held by a paused date.')
  const otherHold = { ...progress, socialWatch: 2,
    night: { watch: 2, used: 2, contacts: [], dateInstance: '00000000-0000-4000-8000-000000000004' } }
  expect(render(otherHold)).not.toContain('Tonight is held by a paused date.')
  const olderDate = startEditionPickedDate(socialBook, { ...datesAt(), socialWatch: 0 }, dateId,
    datePlan.world, '00000000-0000-4000-8000-000000000005')
  expect(olderDate.runs[dateId]?.dateWatch).toBe(0)
  expect(render(reload(olderDate))).toContain('Resume date')
  expect(render(reload(olderDate))).not.toContain('This Free watch is held by a paused date.')
  expect(paused.indexOf('Paused visits')).toBeLessThan(paused.indexOf('aria-label="Dates"'))
  const reserved = render({ ...datesAt(), socialWatch: 2, appointments: { [night.id]: 2 } })
  expect(reserved).toContain('Tonight has a booked visit.')
  expect(reserved).not.toContain('Two short contacts or one long visit available.')
})

it('shares the weekly cap and preserves future appointments when a picked date settles or reopens', async () => {
  const future = { [dateId]: 22, 'unrelated-visit': 5 }
  const initial = { ...datesAt(), socialWatch: 0, appointments: future }
  const instance = '00000000-0000-4000-8000-000000000001'
  const another = '00000000-0000-4000-8000-000000000002'
  expect(startEditionPickedDate(socialBook, initial, dateId, 'wrong-port', instance)).toBe(initial)
  const sameWeekHold = { ...initial, appointments: { [dateId]: 4 } }
  expect(startEditionPickedDate(socialBook, sameWeekHold, dateId, datePlan.world, instance)).toBe(sameWeekHold)
  expect(startEditionPickedDate(socialBook, sameWeekHold, alternate.id, alternate.world, instance)).toBe(sameWeekHold)
  const bookingToday = { ...initial, socialWatch: 1, appointments: { [dateId]: 1, 'unrelated-visit': 5 } }
  expect(startEditionPickedDate(socialBook, bookingToday, dateId, datePlan.world, instance).appointments).toEqual({ 'unrelated-visit': 5 })
  const captain = { name: 'Vale', pronouns: 'they' } as const
  const canonical = { ...initial, captain }
  expect(startEditionPickedDate(socialBook, canonical, dateId, datePlan.world, instance)).toBe(canonical)
  const free = { ...bookingToday, captain }
  const reserved = { ...free, appointments: { ...free.appointments, 'another-night': 2 } }
  expect(startEditionPickedDate(socialBook, reserved, dateId, datePlan.world, instance)).toBe(reserved)
  const immediate = startEditionPickedDate(socialBook, free, dateId, datePlan.world, instance)
  expect(immediate).toMatchObject({ socialWatch: 1, freeWatch: { watch: 1, used: 2 }, night: { watch: 2, used: 2 } })
  expect(immediate.appointments).toEqual({ 'unrelated-visit': 5 })
  expect(startEditionPickedDate(socialBook, immediate, dateId, datePlan.world, instance)).toBe(immediate)
  expect((await completeDate(immediate, 0)).engineering).toEqual(initial.engineering)
  const art = { sha256: 'c'.repeat(64), bytes: 120 }
  const opened = startEditionPickedDate(socialBook, initial, dateId, datePlan.world, instance, art)
  const active = opened.runs[dateId]!
  expect(active?.pickedDate).toEqual({ instance, venue: datePlan.world, art })
  expect(opened.freeWatch).toBe(initial.freeWatch)
  expect(opened.night).toBe(initial.night)
  expect(opened.appointments).toBe(future)
  expect(startEditionPickedDate(socialBook, opened, alternate.id, alternate.world, another)).toBe(opened)
  const paused = reload(recordEditionSceneAnswers(opened, active, [0, 0]))
  const settled = await completeDate(paused, 0)
  expect(reload(settled).memories?.[dateId + ':' + instance]).toMatchObject({
    release: socialBook.release.release, dateVenue: datePlan.world, art,
  })
  expect(advanceEditionChapter(settled, active, dateChapter, datePlan, socialBook.catalog)).toBe(settled)
  expect(startEditionPickedDate(socialBook, settled, alternate.id, alternate.world, another)).toBe(settled)
  expect(editionScheduleVisit(settled, socialBook, alternate, 4)).toBe(settled)
  const pausedDecline = reload(recordEditionSceneAnswers(opened, active, [0, 1]))
  const decline = await completeDate(pausedDecline, 1)
  expect(startEditionPickedDate(socialBook, decline, alternate.id, alternate.world, another)).toBe(decline)
  const nextWeek = { ...settled, socialWatch: 22 }
  const second = startEditionPickedDate(socialBook, nextWeek, dateId, datePlan.world, another)
  expect(second.runs[dateId]?.dateWatch).toBe(22)
  expect(second.appointments).toEqual({ 'unrelated-visit': 5 })
  expect(second.engineering).toEqual(initial.engineering)
  expect(second.socialWatch).toBe(nextWeek.socialWatch)
})

it('releases only a canonical picked date’s Night after reloading a Goodnight choice', async () => {
  const base = { ...datesAt(), socialWatch: 1, appointments: { 'later-visit': 5 } }
  const captain = { name: 'Vale', pronouns: 'she' } as const
  const instance = '00000000-0000-4000-8000-000000000004'
  const other = '00000000-0000-4000-8000-000000000005'
  const opened = startEditionPickedDate(socialBook, { ...base, captain }, dateId, datePlan.world, instance)
  expect(opened.night).toEqual({ watch: 2, used: 2, contacts: [], dateInstance: instance })
  const paused = reload(advanceEditionRelationshipWatch(recordEditionSceneAnswers(opened, opened.runs[dateId]!, [0, 1])))
  const successor = { ...socialBook, release: { ...socialBook.release, release: 'fixture-newer' } }
  expect((await openEditionRun(successor, async () => socialBook, paused.runs[dateId]!)).release).toBe(socialBook)
  const declined = reload(await completeDate(paused, 1))
  expect(declined.night).toBeUndefined()
  expect(declined.freeWatch).toEqual({ watch: 1, used: 2 })
  expect(declined.appointments).toEqual(base.appointments)
  expect(declined.dateReceipts?.[member]).toMatchObject({ outcome: 'declined', week: 0 })
  expect(declined.memories?.[dateId + ':' + instance]?.declined).toBe(true)
  expect(editionMorale(declined, member)).toBe(0)
  expect(editionScheduleVisit(declined, socialBook, alternate, 4)).toBe(declined)
  expect(advanceEditionChapter(declined, paused.runs[dateId]!, dateChapter, datePlan, socialBook.catalog)).toBe(declined)

  const unrelated = { watch: 2, used: 2, contacts: [], dateInstance: other }
  expect((await completeDate({ ...paused, night: unrelated }, 1)).night).toEqual(unrelated)
  const oldReservation = { watch: 2, used: 1, contacts: ['other-crew'] }
  const legacy = startEditionPickedDate(socialBook, { ...base, night: oldReservation }, dateId, datePlan.world, instance)
  expect((await completeDate(reload(legacy), 1)).night).toEqual(oldReservation)
})

it('plays a direct date and records the same seat’s Act IV ending in its own pinned memory', async () => {
  const lark: EditionChapterPlan = { ...groundPlan, id: 'ne-fixture-lark', act: 'IV', kind: 'lark', world: 'far-berth', battles: 0, needs: [] }
  const larkChapter: Chapter = { ...make(lark.id), world: lark.world }
  const ending: EditionChapterPlan = { ...lark, id: 'ne-fixture-personal-ending', kind: 'personal-ending', member,
    cast: [member], needs: [lark.id], flags: ['ne-fixture-ending-closed'],
    ending: { title: 'At the Last Harbor', standing: 'true-love', defer: 'ne-fixture-ending-deferred' } }
  const chapter: Chapter = { ...make(ending.id), world: ending.world, needs: ending.needs, scenes: [{
    ...make(ending.id).scenes[0]!, cast: [{ heroine: member }],
    steps: [{ kind: 'line', speaker: member, text: 'We can see the far shore.' },
      { kind: 'choice', options: [{ text: 'Stay', then: [{ kind: 'flag', flag: ending.flags[0]!, set: true }] },
        { text: 'Another day', then: [{ kind: 'flag', flag: ending.ending!.defer, set: true }] }] }],
  }] }
  const candidate: LoadedEdition = { ...socialBook, catalog: { ...socialBook.catalog, chapters: [
    ...socialBook.catalog.chapters, lark, ending,
  ] }, story: { ...socialBook.story, chapters: { ...socialBook.story.chapters, [lark.id]: larkChapter, [ending.id]: chapter } } }
  const fresh = datesAt()
  const initial = { ...fresh, anchor: datePlan.world, appointments: { 'ne-unrelated-night': 8 },
    relationships: { ...fresh.relationships, [member]: { romance: true, 'true-love': true } } } satisfies EditionProgress
  const date = startEditionPickedDate(candidate, initial, dateId, datePlan.world, '00000000-0000-4000-8000-000000000003')
  const dated = await completeDate(date, 0)
  expect(editionMorale(dated, member)).toBe(100)
  expect(beginEditionChapter(candidate, dated, ending)).toBeUndefined()
  const larkRun = beginEditionChapter(candidate, dated, lark)!
  const onLocation = editionAcceptRun(dated, larkRun, lark, candidate.catalog)
  const larkDone = advanceEditionChapter(onLocation, larkRun, larkChapter, lark, candidate.catalog)
  expect(larkDone.completed).toContain(lark.id)
  expect(larkDone.anchor).toBe(datePlan.world)
  expect(editionChapterBlock(candidate, larkDone, { ...ending, world: 'other-world' })).toBe('Available at another port.')
  const wrongSeat = { ...larkDone, relationships: { [crew[1]!.id]: { 'true-love': true } } } satisfies EditionProgress
  expect(editionChapterBlock(candidate, wrongSeat, ending)).toMatch(/True Love/)
  const run = beginEditionChapter(candidate, larkDone, ending)!
  const firstVisit = editionAcceptRun(larkDone, run, ending, candidate.catalog)
  const atDefer = recordEditionSceneAnswers(firstVisit, run, [0, 1])
  const deferred = reload(advanceEditionChapter(atDefer, { ...atDefer.runs[ending.id]!, flags: { [ending.ending!.defer]: true } },
    chapter, ending, candidate.catalog))
  expect(deferred.completed).not.toContain(ending.id)
  expect(deferred.flags).toContain(ending.ending!.defer)
  expect(deferred.memories?.[ending.id + ':declined']).toMatchObject({ declined: true, scenes: ['01'] })
  const retry = beginEditionChapter(candidate, deferred, ending)!
  const opened = editionAcceptRun(deferred, retry, ending, candidate.catalog)
  const paused = reload(recordEditionSceneAnswers(opened, run, [0]))
  const next = { ...candidate, release: { ...candidate.release, release: 'fixture-after-ending' } }
  const archived = await openEditionRun(next, async () => candidate, paused.runs[ending.id]!)
  expect(archived.release).toBe(candidate)
  expect(advanceEditionChapter(paused, paused.runs[ending.id]!, chapter, ending, candidate.catalog)).toBe(paused)
  const resolved = recordEditionSceneAnswers(paused, paused.runs[ending.id]!, [0, 0])
  const completedRun = { ...resolved.runs[ending.id]!, flags: { [ending.flags[0]!]: true } }
  const finished = reload(advanceEditionChapter(resolved, completedRun, chapter, archived.plan, archived.release.catalog))
  expect(finished.flags).toContain(ending.flags[0])
  expect(finished.flags).not.toContain(ending.ending!.defer)
  expect(finished.completed).toContain(ending.id)
  expect(finished.engineering).toEqual(initial.engineering)
  expect(finished.socialWatch).toBe(initial.socialWatch)
  expect(finished.anchor).toBe(initial.anchor)
  expect(finished.appointments).toEqual(initial.appointments)
  expect(editionMorale(finished, member)).toBe(100)
  expect(advanceEditionChapter(finished, completedRun, chapter, ending, candidate.catalog)).toBe(finished)
  const memory = finished.memories![ending.id]!
  expect(memory).toMatchObject({ release: candidate.release.release, title: ending.ending!.title, participants: [member], scenes: ['00'] })
  expect(await openEditionMemory(next, async () => candidate, memory)).toBe(candidate)
  const stillPaused = renderToStaticMarkup(createElement(EditionRelationshipBook, { loaded: candidate, progress: paused,
    seat: member, busy: false, converse: () => {}, replay: () => {}, open: () => {}, book: () => {} }))
  expect(stillPaused).toMatch(/Personal ending.*Resume ending/)
  const journal = renderToStaticMarkup(createElement(EditionRelationshipBook, { loaded: candidate, progress: finished,
    seat: member, busy: false, converse: () => {}, replay: () => {}, open: () => {}, book: () => {} }))
  expect(journal).toContain('Replay At the Last Harbor')
  expect(journal).toContain('At the Last Harbor · Deferred')
})
