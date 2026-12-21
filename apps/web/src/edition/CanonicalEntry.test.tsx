import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { editionChapterScenes, editionPartyFlag, parseCaptainIdentity, type Chapter, type EditionChapterPlan, type EditionParty,
  type EditionSeat, type Scene, type StoryPack } from '@cyber/domain'
import { CAMPAIGN_ENTRY } from '../app/campaign'
import { playScene } from '../story/runner'
import { CanonicalCaptainSetup, CanonicalNavigation, CanonicalOpenings, CanonicalTitle } from './CanonicalEntry'
import { CanonicalMenu, canonicalJournal } from './CanonicalMenu'
import { CANONICAL_PLACES, canonicalBookAvailable, canonicalOpenings, canonicalPlaceBlocked, recommendedOpening } from './canonical'
import { openEditionMemory, openEditionProfile, openEditionRun, pinEditionBook, reconcileEditionBook } from './archive'
import type { LoadedEdition } from './load'
import { advanceEditionStation, editionCrewAtStation } from './fleet'
import { advanceEditionChapter, advanceEditionRelationshipWatch, beginEditionChapter, editionAcceptRun, editionSaveKey,
  editionSceneAnswers, freshEdition, parseEditionProgress, readEditionProgress, reconcileEditionProgress, recordEditionSceneAnswers, type EditionProgress } from './progress'
import { beginEditionRelationship, finishEditionRelationshipScene, saveEditionRelationshipAnswers } from './relationships'

const parties: EditionParty[] = Array.from({ length: 40 }, (_, index) => {
  const number = index + 1
  const seats: EditionSeat[] = Array.from({ length: 5 }, (_, slot) => {
    const id = 'invented-' + number + '-' + (slot + 1)
    return { id, name: 'Crew ' + number + '.' + (slot + 1), speaker: id, board: 'uma', role: 'vanguard', job: 'engineer' }
  })
  return { number, seats, leader: seats[0]!.id, world: 'harbor', system: 'fixture', wave: 1,
    pair: 'duo-' + Math.ceil(number / 2), sister: number % 2 ? number + 1 : number - 1 }
})
const seat = parties[0]!.seats[0]!
const plan = (id: string, act: EditionChapterPlan['act'], kind: EditionChapterPlan['kind']): EditionChapterPlan => ({
  id: 'ne-' + id, act, stage: 'ne1', kind, world: 'harbor', number: 5,
  danger: 1, cast: [seat.id], leads: [], needs: [], flags: [], battles: 0,
})
const homes = parties.flatMap(party => party.seats.map(member => ({
  ...plan('home-' + member.id, 'prologue', 'home'), cast: [member.id], party: party.number, member: member.id,
})))
const aboard = { ...plan('duo-aboard', 'I', 'aboard'), needs: [homes[0]!.id], flags: [editionPartyFlag(1), editionPartyFlag(2)] }
const bond = { ...plan('meet', 'II', 'bond'), party: 1, member: seat.id, needs: [aboard.id] }
const operation = { ...plan('orders', 'II', 'capital-op'), party: 1, needs: [bond.id] }
const talk = 'ne-social-fixture-deck'

function chapter(id: string, steps: Scene['steps'], who = seat.id): Chapter {
  return { schemaVersion: 1, id, world: 'harbor', number: 5, danger: 1, leads: [], needs: [], missions: [], debrief: { steps: [] },
    scenes: [{ id: id + '-scene', place: 'deck', trigger: { talk: 'deck' }, cast: [{ heroine: who }], steps }] }
}

const chapters = Object.fromEntries([
  ...homes.map(home => chapter(home.id, [
    { kind: 'narrate', text: 'The tide turns.' },
    { kind: 'choice', options: [{ text: 'Wait', then: [] },
      { text: 'Take the stairs', then: [{ kind: 'flag', flag: 'fixture-passed-the-quay', set: true }] }] },
  ], home.member)),
  chapter(aboard.id, aboard.flags.map(flag => ({ kind: 'flag', flag, set: true }))),
  chapter(bond.id, [{ kind: 'line', speaker: seat.id, text: 'Welcome aboard.' }]),
  chapter(talk, [{ kind: 'line', speaker: seat.id, text: 'The lights held all night.' }]),
  chapter(operation.id, [{ kind: 'narrate', text: 'The station signals ready.' }]),
].map(row => [row.id, row]))

const book: LoadedEdition = {
  manifestSha256: 'a'.repeat(64),
  release: { campaign: 'edition', schemaVersion: 1, frame: false, release: 'invented-canonical-book', pages: [] },
  catalog: { schemaVersion: 1, canonRevision: 2, partyRevision: 1, parties,
    pairs: [{ id: 'duo-1', system: 'fixture', parties: [1, 2], seats: parties.slice(0, 2).flatMap(party => party.seats.map(member => member.id)),
      aboard: aboard.id, flags: [editionPartyFlag(1), editionPartyFlag(2)] }],
    chapters: [...homes, aboard, bond, operation], scenarios: {}, enemies: [], placeholders: [],
    relationships: { profiles: { [seat.id]: [{ chapter: talk, kind: 'talk', threshold: 0, title: 'Deck watch' }] }, rest: {} },
    social: { schemaVersion: 1, perks: {}, expandedSeats: [] },
  },
  story: { chapters, casting: { schemaVersion: 1, leads: [], crewOrder: [], heroines: [], minor: [] },
    worlds: {}, files: {}, calls: {}, bonds: {}, events: {} } satisfies StoryPack,
}

const reload = (state: EditionProgress) => parseEditionProgress(JSON.parse(JSON.stringify(state)))!

async function play(scene: Scene, choice = 0) {
  const answers: number[] = []
  const flags: Record<string, boolean> = {}
  await playScene(scene, {
    line: async () => { answers.push(0) }, wait: async () => {}, emote: async () => {},
    choose: async () => { answers.push(choice); return choice },
    call: async () => { throw new Error('Unexpected call') },
    battle: async () => { throw new Error('Unexpected battle') },
    effect: step => { if (step.kind === 'flag') flags[step.flag] = step.set },
  }, { pack: book.story, squad: [], skipping: () => false, stopSkipping: () => {} })
  return { answers, flags }
}

async function playChapter(state: EditionProgress, chapterPlan: EditionChapterPlan, choice?: number) {
  const run = beginEditionChapter(book, state, chapterPlan)!
  const opened = editionAcceptRun(state, run, chapterPlan, book.catalog)
  const scene = editionChapterScenes(chapters[chapterPlan.id]!)[0]!
  const branch = await play(scene, choice)
  const paused = reload(branch.answers.length ? recordEditionSceneAnswers(opened, run, branch.answers) : opened)
  const saved = paused.runs[chapterPlan.id]!
  expect(editionSceneAnswers(saved)).toEqual(branch.answers)
  const laterBook = { ...book, release: { ...book.release, release: 'invented-later-book' } }
  expect((await openEditionRun(laterBook, async () => book, saved)).release).toBe(book)
  return advanceEditionChapter(paused, { ...saved, flags: branch.flags }, chapters[chapterPlan.id]!, chapterPlan, book.catalog)
}

it('closes the installed canonical opening, deck interaction and separate Operations watch through a saved profile', async () => {
  expect(CAMPAIGN_ENTRY).toBe('/campaign')
  expect(CANONICAL_PLACES.filter(place => !canonicalPlaceBlocked(place, false))).toEqual(['district', 'crew-book', 'party'])
  expect(CANONICAL_PLACES.some(place => canonicalPlaceBlocked(place, true))).toBe(false)
  expect(editionSaveKey(book, true)).toBe('cyber.edition.canon.v1.1.2.authored')
  expect(editionSaveKey(book)).toBe('cyber.edition.v1.1.2.authored')
  expect(canonicalBookAvailable(book)).toBe(true)
  expect(canonicalBookAvailable({ ...book, release: { ...book.release, frame: true } })).toBe(false)
  expect(canonicalBookAvailable({ ...book, story: { ...book.story, chapters: {} } })).toBe(false)
  const openingTitle = renderToStaticMarkup(<CanonicalTitle place="Harbor" waiting={false} play={() => {}} continueGame={() => {}}
    saveProfile={() => {}} owner={false} syncError="" retry={() => {}} />)
  expect(openingTitle).toContain('>Play<')
  expect(openingTitle).toContain('>Settings<')
  const launch = renderToStaticMarkup(<CanonicalCaptainSetup begin={() => {}} browse={() => {}} back={() => {}} place="Harbor" />)
  expect(launch).toContain('Captain’s name')
  expect(launch).toContain('They / them')
  expect(launch).toContain('She / her')
  expect(launch).toContain('He / him')
  expect(parseCaptainIdentity({ name: '   ', pronouns: 'they' })).toBeUndefined()
  const captain = parseCaptainIdentity({ name: ' Vale ', pronouns: 'she' })!
  const start = reload(pinEditionBook(book, reconcileEditionProgress({ ...freshEdition(), captain }, book.catalog)))
  expect(start.captain).toEqual({ name: 'Vale', pronouns: 'she' })
  const openings = canonicalOpenings(book)
  const recommended = recommendedOpening(openings)!
  expect(openings).toHaveLength(200)
  expect(recommended.seat.id).toBe(seat.id)
  expect(beginEditionChapter(book, start, openings.at(-1)!.plan)?.chapter).toBe(homes.at(-1)!.id)
  const browse = renderToStaticMarkup(<CanonicalOpenings openings={openings} busy={false} recommend choose={() => {}} show={() => {}} />)
  expect(browse).toContain('Browse all 200 prologues')
  expect(browse).toContain(openings.at(-1)!.seat.name)
  const home = await playChapter(start, recommended.plan, 1)
  expect(home.flags).toContain('fixture-passed-the-quay')
  expect(home.completed).toEqual([recommended.plan.id])
  expect(editionCrewAtStation(home, book.catalog)).toEqual([])
  const boarded = await playChapter({ ...home, place: 'district' }, aboard)
  expect(boarded.place).toBe('decks')
  const met = await playChapter(boarded, bond)
  expect(editionCrewAtStation(met, book.catalog).map(row => row.seat.id)).toContain(seat.id)
  const nav = renderToStaticMarkup(<CanonicalNavigation current="decks" select={() => {}} aboard openMenu={() => {}} />)
  for (const title of ['Homestretch', 'Calendar', 'Heroines', 'Chapters']) expect(nav).toContain(title)
  expect(nav).not.toMatch(/ranked|preview|development/i)
  const free = advanceEditionRelationshipWatch(met)
  expect(free.engineering).toBe(met.engineering)
  const conversation = beginEditionRelationship(free, book, seat.id, talk)
  const deck = await play(chapters[talk]!.scenes[0]!)
  const paused = reload(saveEditionRelationshipAnswers(conversation, conversation.relationshipRun!, deck.answers))
  expect(paused.relationshipRun?.release).toEqual(book.release.release)
  const spoke = finishEditionRelationshipScene(paused, book, paused.relationshipRun!, deck.flags, 0)
  expect(spoke.memories?.[talk]?.participants).toEqual([seat.id])
  expect(spoke.engineering).toEqual(free.engineering)
  const orders = await playChapter(spoke, operation)
  expect(orders.completed).toContain(operation.id)
  const offClock = reload(advanceEditionStation(orders, book.catalog))
  expect(offClock.engineering.absoluteWatch).toBe(orders.engineering.absoluteWatch + 1)
  expect(offClock.socialWatch).toBe(free.socialWatch)
  expect(offClock.memories?.[talk]).toEqual(spoke.memories?.[talk])
  expect(offClock.book).toEqual(start.book)
  const title = renderToStaticMarkup(<CanonicalTitle captain={offClock.captain} place="Homestretch" waiting={false}
    play={() => {}} continueGame={() => {}} saveProfile={() => {}} owner={false} syncError="" retry={() => {}} />)
  expect(title).toContain('>Continue<')

  const beforeRead = JSON.stringify(offClock)
  const view = { select: () => {}, close: () => {}, title: () => {}, saveProfile: () => {}, loaded: book, busy: false,
    replay: () => {}, notice: '', progress: offClock,
    save: { owner: true, waiting: false, syncError: 'Online backup is unavailable.', retry: () => {} } }
  const menu = renderToStaticMarkup(<CanonicalMenu page="menu" {...view} />)
  const entries = menu.match(/>(Journal|Profile|Settings|Title)<\/button>/g)
  expect(entries).toEqual(['>Journal</button>', '>Profile</button>', '>Settings</button>', '>Title</button>'])
  const journal = renderToStaticMarkup(<CanonicalMenu page="journal" {...view} />)
  expect(journal).toContain('Replay Deck watch')
  expect(canonicalJournal(book, offClock, 'chapters').map(row => row.key)).toContain(operation.id)
  expect(canonicalJournal(book, { ...offClock, clearedApproaches: ['invented-bridge'], groundWins: ['invented-ground'] }, 'operations'))
    .toEqual([
      { key: 'bridge:invented-bridge', title: 'Archived approach', detail: 'Bridge cleared' },
      { key: 'ground:invented-ground', title: 'Archived ground operation', detail: 'Ground victory' },
    ])
  expect(await openEditionMemory(book, async () => { throw new Error('Wrong pinned book') }, offClock.memories![talk]!)).toBe(book)
  const settings = renderToStaticMarkup(<CanonicalMenu page="settings" {...view} />)
  expect(settings).toContain('Save &amp; Sync')
  expect(settings).toContain('Online backup is unavailable.')
  const profile = renderToStaticMarkup(<CanonicalMenu page="profile" {...view} />)
  expect(profile).toContain('value="Vale"')
  expect(JSON.stringify(offClock)).toBe(beforeRead)
})

it('keeps retired device data out and adopts compatible canonical updates only after a safe checkpoint', async () => {
  const oldKey = editionSaveKey(book) + '.owner.fixture'
  const canonKey = editionSaveKey(book, true) + '.owner.fixture'
  const old = JSON.stringify({ ...freshEdition(), flags: ['retired-only'] })
  vi.stubGlobal('localStorage', { getItem: (key: string) => key === oldKey ? old : null })
  try {
    expect(readEditionProgress(oldKey).flags).toEqual(['retired-only'])
    expect(readEditionProgress(canonKey)).toEqual(freshEdition())
  } finally { vi.unstubAllGlobals() }
  const before = pinEditionBook(book, { ...freshEdition(), captain: { name: 'Vale', pronouns: 'he' }, place: 'calendar', socialWatch: 1 })
  const updated: LoadedEdition = { ...book, manifestSha256: 'b'.repeat(64), release: {
    ...book.release, schemaVersion: 2, release: 'invented-canonical-update',
    continuity: { profile: { partyRevision: 1, canonRevision: 2 }, prior: before.book! },
  } }
  const load = async (id: string) => { expect(id).toBe(book.release.release); return book }
  const archive = await openEditionProfile(updated, load, before.book)
  const backup = vi.fn()
  expect(reconcileEditionBook(archive, before, false, backup)).toBe(before)
  const first = beginEditionChapter(book, before, homes[0]!)!
  const paused = reload(editionAcceptRun(before, first, homes[0]!, book.catalog))
  expect(reconcileEditionBook(archive, paused, true, backup)).toBe(paused)
  expect(backup).not.toHaveBeenCalled()
  const adopted = reconcileEditionBook(archive, before, true, backup)
  expect(backup).toHaveBeenCalledExactlyOnceWith(before.book, before)
  expect(adopted).toMatchObject({ captain: before.captain, place: 'calendar', socialWatch: 1,
    book: { release: updated.release.release, sha256: updated.manifestSha256 } })
  expect(editionSaveKey(updated, true)).toBe(editionSaveKey(book, true))
})
