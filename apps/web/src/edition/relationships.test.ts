import { openEditionRun } from './archive'
import { describe, expect, it } from 'vitest'
import { commandStart, editionPartyFlag, resumeCommand, type EditionCatalog, type EditionChapterPlan,
  type EditionRelationshipActivity, type EditionSeat, type EditionSortie, type Chapter } from '@cyber/domain'
import { issueEditionOrder, launchEditionBridge, settleEditionBridge } from './fleet'
import type { LoadedEdition } from './load'
import { advanceEditionChapter, advanceEditionRelationshipWatch, freshEdition, parseEditionProgress,
  reconcileEditionProgress, type EditionProgress, type EditionRun } from './progress'
import { beginEditionRelationship, consumeEditionRest, editionActivities, editionGroundReadiness, editionStanding,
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
