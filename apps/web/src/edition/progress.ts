import { replayBattle, type BattleAction, type BattleInput, type Role } from '@cyber/battle'
import { addEditionMaterials, CAMPAIGN_ACT_XP, editionArchive, editionBoardingStatus, EDITION_DUTIES, EDITION_LABELS, editionGroundMaterials, freshEditionWorkshop, parseEditionWorkshop, editionChapterScenes, editionEligiblePairs, EDITION_NIGHT_OUTCOMES, editionNightFlag, editionNightOutcomes, ROLES, type EditionBridgeRun, type EditionCutter, editionInstalledHabitats, editionProjectStatus, editionReady, editionRoster, editionWatchForecast, parseEditionEngineering, parseEditionHousing, reconcileEditionHousing,
  type Chapter, type Rig, type EditionCatalog, type EditionChapterPlan, type EditionEngineering, type EditionHousing, type EditionWorkshop } from '@cyber/domain'
import { parseCaptainIdentity, type CaptainIdentity } from '@cyber/domain'
import { CANONICAL_PLACES, canonicalHasBoarded, type CanonicalPlace } from './canonical'
import type { SocialMediaPin } from '../content/social-art'
import type { LoadedEdition } from './load'
import { editionPrismBlock } from './prism'
import { editionStanding, editionTracksMemory, finishEditionDate, encodeEditionAnswers, finishEditionVisitJournal, parseEditionRelationshipState,
  type EditionDateReceipt, type EditionMemory, type EditionReadiness, type EditionRelationshipRun, type EditionRest } from './relationships'
import { editionAwaySeats, editionPassageChapterBlock, editionVoyageAway, parseEditionPassageRelief, parseEditionVoyages, type EditionVoyage, type PassageRelief } from './expeditions'

export interface EditionBattleRun {
  mission: string
  input: BattleInput
  actions: BattleAction[]
  started?: boolean
  locked?: boolean
  result?: 'squad' | 'enemy'
  readiness?: Record<string, EditionReadiness>
}

export interface EditionRun {
  release: string
  chapter: string
  index: number
  flags: Record<string, boolean>
  victories: string[]
  battle?: EditionBattleRun
  bridge?: EditionBridgeRun
  pair?: string
  rapport?: number
  sceneAnswers?: number[]
  memoryScenes?: string[]
  restCompleted?: true
  dateWatch?: number
  shoreDate?: true
  pickedDate?: { instance: string; venue: string; art?: SocialMediaPin | null }
  bookedDateArt?: SocialMediaPin | null
}

export interface EditionProgress {
  version: 1
  book?: { release: string; sha256: string }
  captain?: CaptainIdentity
  place?: CanonicalPlace
  returnPlace?: CanonicalPlace
  chapterFocus?: string
  party: number
  member?: string
  resident?: string
  housing: EditionHousing
  engineering: EditionEngineering
  boardingReleases: Record<string, string>
  completed: string[]
  flags: string[]
  runs: Record<string, EditionRun>
  roles?: Record<string, Role>
  rigs?: Record<string, Rig>
  workshop?: EditionWorkshop
  recovery?: Record<string, number>
  xp?: Record<string, number>
  rapport?: Record<string, number>
  bridgeDrills?: Record<string, number>
  groundWins?: string[]
  clearedApproaches?: string[]
  cutters?: Record<string, EditionCutter>
  voyages?: Record<string, EditionVoyage>
  passageRelief?: Record<string, PassageRelief>
  socialWatch?: number
  freeWatch?: { watch: number; used: number }
  shoreWatch?: number
  relationshipRun?: EditionRelationshipRun
  talkDay?: Record<string, number>
  milestoneDay?: Record<string, number>
  relationships?: Record<string, Partial<Record<'trusted' | 'romance' | 'true-love', true>>>
  rest?: Record<string, EditionRest>
  morale?: Record<string, number>
  dateReceipts?: Record<string, EditionDateReceipt>
  restGranted?: string[]
  memories?: Record<string, EditionMemory>
  night?: { watch: number; used: number; contacts: string[]; dateInstance?: string }
  appointments?: Record<string, number>
  anchor?: string
  portWork?: Record<string, number>
  berthWork?: string[]
}

export const freshEdition = (): EditionProgress => ({
  version: 1, party: 1, completed: [], flags: [], runs: {}, housing: parseEditionHousing(null),
  engineering: parseEditionEngineering(null), boardingReleases: {},
})
export function editionSaveKey({ catalog, release }: LoadedEdition, canonical = false) {
  const profile = release.continuity?.profile ?? catalog
  const canonRevision = release.release.startsWith('soul-edition-') ? `souls-${profile.canonRevision}` : profile.canonRevision
  return [canonical ? 'cyber.edition.canon.v1' : 'cyber.edition.v1', profile.partyRevision, canonRevision, release.frame ? 'frame' : 'authored'].join('.')
}

export function parseEditionProgress(raw: unknown): EditionProgress | null {
  try {
    const value = raw as EditionProgress | null
    if (value?.version !== 1 || !Number.isInteger(value.party) || value.party < 1 || value.party > 50 ||
      !Array.isArray(value.completed) || value.completed.some(id => typeof id !== 'string') ||
      !Array.isArray(value.flags) || value.flags.some(id => typeof id !== 'string') ||
      !value.runs || typeof value.runs !== 'object' || Array.isArray(value.runs)) return null
    if (value.book !== undefined) {
      if (typeof value.book?.release !== 'string' || typeof value.book.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(value.book.sha256)) return null
      editionArchive(value.book.release)
    }
    const { socialWatch, shoreWatch, captain: rawCaptain, place, returnPlace, chapterFocus, ...rest } = value
    const captain = parseCaptainIdentity(rawCaptain)
    const housing = parseEditionHousing(value.housing)
    return { ...rest, ...(captain ? { captain } : {}), ...(place && CANONICAL_PLACES.includes(place) ? { place } : {}),
      ...(returnPlace && returnPlace !== 'operations' && CANONICAL_PLACES.includes(returnPlace) ? { returnPlace } : {}),
      ...(typeof chapterFocus === 'string' && Object.hasOwn(value.runs, chapterFocus) ? { chapterFocus } : {}),
      ...(typeof socialWatch === 'number' && Number.isSafeInteger(socialWatch) && socialWatch >= 0 && socialWatch < Number.MAX_SAFE_INTEGER ? { socialWatch } : {}),
      ...(typeof shoreWatch === 'number' && Number.isSafeInteger(shoreWatch) && shoreWatch >= 0 && shoreWatch % 3 === 0 ? { shoreWatch } : {}),
      housing, engineering: parseEditionEngineering(value.engineering, housing.installed),
      boardingReleases: value.boardingReleases ?? {},
      ...(value.workshop ? { workshop: parseEditionWorkshop(value.workshop) } : {}),
      ...(value.voyages ? { voyages: parseEditionVoyages(value.voyages) } : {}),
      ...(value.passageRelief ? { passageRelief: parseEditionPassageRelief(value.passageRelief) } : {}),
      ...(value.portWork ? { portWork: scoreRecord(value.portWork) } : {}),
      ...(Array.isArray(value.berthWork) ? { berthWork: [...new Set(value.berthWork.filter(id => typeof id === 'string'))] } : {}),
      ...(value.roles ? { roles: Object.fromEntries(Object.entries(value.roles).filter(([, role]) => ROLES.includes(role))) } : {}),
      ...(value.recovery ? { recovery: scoreRecord(value.recovery) } : {}),
      ...(value.xp ? { xp: scoreRecord(value.xp) } : {}), ...(value.rapport ? { rapport: scoreRecord(value.rapport) } : {}),
      ...(value.bridgeDrills ? { bridgeDrills: scoreRecord(value.bridgeDrills) } : {}), ...parseEditionRelationshipState(value) }
  } catch { return null }
}

export function readEditionProgress(key: string): EditionProgress {
  try { return parseEditionProgress(JSON.parse(localStorage.getItem(key) ?? 'null')) ?? freshEdition() }
  catch { return freshEdition() }
}

export function reconcileEditionProgress(progress: EditionProgress, catalog: EditionCatalog): EditionProgress {
  const installed = editionInstalledHabitats(progress.engineering)
  const current = progress.housing
  const same = current.installed.length === installed.length && current.installed.every((room, i) => room === installed[i])
  const housing = reconcileEditionHousing(same ? current : { ...current, installed }, editionRoster(catalog, progress.completed, progress.flags))
  if (catalog.parties.length === 40 && progress.socialWatch === undefined) {
    return { ...progress, housing, socialWatch: progress.engineering.absoluteWatch }
  }
  return housing === progress.housing ? progress : { ...progress, housing }
}

export function editionChapterAvailable(loaded: LoadedEdition, progress: EditionProgress, plan: EditionChapterPlan) {
  return !!(loaded.story.chapters[plan.id] || progress.runs[plan.id] || progress.boardingReleases[plan.id])
}

export function editionChapterBlock(loaded: LoadedEdition, progress: EditionProgress, plan: EditionChapterPlan) {
  if (progress.runs[plan.id]) return ''
  if (plan.ending && plan.ending.standing !== 'true-love') return 'This personal ending is unavailable.'
  const catalog = loaded.catalog
  const pair = plan.kind === 'aboard' ? catalog.pairs.find(row => row.aboard === plan.id) : undefined
  if (progress.completed.includes(plan.id) && (!pair || editionBoardingStatus(pair, progress.completed, progress.flags) !== 'partial')) return 'Complete'
  if (!editionChapterAvailable(loaded, progress, plan)) return 'Awaiting Story'
  // Dates use accepted relationship claims, which are recorded outside completed chapters.
  if (plan.date) return ''
  const missing = plan.needs.filter(id => !progress.completed.includes(id))
  if (missing.length) {
    const first = catalog.chapters.find(row => row.id === missing[0])
    if (!first) return 'Finish the required chapter'
    const party = catalog.parties.find(row => row.number === first.party)
    const seat = party?.seats.find(row => row.id === first.member)
    if (first.kind === 'aboard') {
      const boarding = catalog.pairs.find(row => row.aboard === first.id)
      if (boarding) return 'Board Parties ' + boarding.parties.join(' and ') + (missing.length > 1 ? ' · ' + missing.length + ' pairs left' : '')
    }
    const requirement = EDITION_LABELS[first.kind] + (seat ? ' · ' + seat.name : first.party ? ' · Party ' + first.party : '')
    return 'Finish ' + requirement + (missing.length > 1 ? ' · ' + missing.length + ' left' : '')
  }
  if (plan.ending && plan.member) {
    const seat = plan.member
    const contact = editionVisitContacts(progress, catalog)(seat)
    if (contact) return contact
    if (!progress.relationships?.[seat]?.['true-love']) return 'Reach True Love with this crew member.'
    if (progress.relationshipRun || Object.values(progress.runs).some(run => run.dateWatch !== undefined || run.battle || run.bridge)) {
      return 'Resume the activity in progress.'
    }
    // A settled Lark chapter grants access to its local ending venues. Homestretch keeps its port.
    const localLark = catalog.chapters.some(chapter => chapter.kind === 'lark' && chapter.world === plan.world && plan.needs.includes(chapter.id))
    if (!localLark && (progress.anchor ?? catalog.parties[0]?.world) !== plan.world) return 'Available at another port.'
  }
  if (plan.prism) return editionPrismBlock(catalog, progress, plan.prism)
  return editionReady(plan, catalog, progress.completed, progress.flags) ? '' : 'Finish shared boarding'
}

export function beginEditionChapter(loaded: LoadedEdition, progress: EditionProgress, plan: EditionChapterPlan, pair?: string): EditionRun | undefined {
  const prior = progress.runs[plan.id]
  if (prior) return prior
  if (editionChapterBlock(loaded, progress, plan)) return
  if (editionVisitKind(plan) ? editionVisitBlock(progress, loaded.catalog, plan) :
      editionPassageChapterBlock(progress, loaded.catalog, plan)) return
  const needsPair = (plan.cast === 'any' && plan.battles > 0) || plan.kind === 'crossing' || !!plan.pair && plan.act === 'III'
  const validPairs = needsPair ? editionEligiblePairs(loaded.catalog, plan, progress.completed, progress.flags)
    .filter(pair => plan.pair || !editionVoyageAway(progress, pair.id)) : []
  const selection = needsPair ? validPairs.find(entry => entry.id === (pair ?? plan.pair)) ?? (pair ? undefined : validPairs[0]) : undefined
  if (needsPair && !selection) return
  const run = { release: progress.boardingReleases[plan.id] ?? loaded.release.release,
    chapter: plan.id, index: 0, flags: {}, victories: [], pair: selection?.id }
  return attachEditionBridge(loaded.catalog, progress, run, 'entry')
}

export function attachEditionBridge(catalog: EditionCatalog, progress: EditionProgress, run: EditionRun,
  placement: EditionBridgeRun['placement'], mission?: string): EditionRun {
  const id = catalog.bridgeByChapter?.[run.chapter]
  const sortie = id ? catalog.sorties?.[id] : undefined
  if (!id || !sortie || sortie.placement !== placement || progress.clearedApproaches?.includes(id)) return run
  return { ...run, bridge: { sortie: id, placement, mission, pair: run.pair, actions: [] } }
}

const scoreRecord = (scores: Record<string, number> | undefined) => Object.fromEntries(
  Object.entries(scores ?? {}).filter(([, value]) => Number.isSafeInteger(value) && value >= 0),
)

const RAPPORT_THRESHOLDS = [30, 60, 100, 150]
export const editionRapportRank = (score: number) => RAPPORT_THRESHOLDS.filter(threshold => threshold <= score).length
export const editionNextRapport = (score: number) => RAPPORT_THRESHOLDS.find(threshold => threshold > score)
export const editionVisitKind = (plan: EditionChapterPlan) => ['night', 'shared', 'duet', 'date'].includes(plan.kind)

export function editionNightOutcome(progress: EditionProgress, plan: EditionChapterPlan) {
  if (plan.kind !== 'night' || !plan.member || !progress.completed.includes(plan.id)) return
  return editionNightOutcomes(plan).find(outcome => progress.flags.includes(editionNightFlag(plan.member!, outcome)))
}

export function editionSceneAnswers(run: EditionRun) {
  const answers = run.sceneAnswers
  return Array.isArray(answers) && answers.length <= 500 && answers.every(value => Number.isSafeInteger(value) && value >= 0 && value < 100)
    ? answers : []
}

export function recordEditionSceneAnswers(progress: EditionProgress, run: EditionRun, sceneAnswers: number[]): EditionProgress {
  const current = progress.runs[run.chapter]
  if (!current || current.release !== run.release || current.index !== run.index || current.dateWatch !== run.dateWatch ||
      current.pickedDate?.instance !== run.pickedDate?.instance || current.battle || current.bridge ||
      sceneAnswers.length <= editionSceneAnswers(current).length || sceneAnswers.length > 500) return progress
  return { ...progress, runs: { ...progress.runs, [run.chapter]: { ...current, sceneAnswers } } }
}

export const editionRelationshipWatch = (progress: EditionProgress) => progress.socialWatch ?? progress.engineering.absoluteWatch

export function advanceEditionRelationshipWatch(progress: EditionProgress) {
  const watch = progress.socialWatch
  return watch === undefined || watch >= Number.MAX_SAFE_INTEGER - 1 ? progress : { ...progress, socialWatch: watch + 1 }
}

export function editionHasVisitBooking(progress: EditionProgress, id: string) {
  return (progress.appointments?.[id] ?? -1) >= editionRelationshipWatch(progress)
}

export function editionNightUsage(progress: EditionProgress) {
  const watch = editionRelationshipWatch(progress)
  return progress.night?.watch === watch ? progress.night : { watch, used: 0, contacts: [] }
}

export const editionGroundDeployed = (battle?: EditionBattleRun) => !!(battle?.started || battle?.locked)
export const editionHasActiveDeployment = (progress: EditionProgress) =>
  Object.values(progress.runs).some(run => !!run.bridge?.input || editionGroundDeployed(run.battle))

export function editionCrewDeployment(progress: EditionProgress) {
  const seats = editionAwaySeats(progress)
  const speakers = new Set<string>()
  for (const { battle, bridge } of Object.values(progress.runs)) {
    if (battle && editionGroundDeployed(battle)) for (const unit of battle.input.units) {
      if (unit.side === 'squad' && unit.ref) seats.add(unit.ref.id)
    }
    for (const actor of bridge?.input?.presentation?.present ?? []) speakers.add(String(actor.speaker))
  }
  return { seats, speakers }
}

export function editionVisitContacts(progress: EditionProgress, catalog: EditionCatalog) {
  const residents = new Map(editionRoster(catalog, progress.completed, progress.flags).map(row => [row.seat.id, row]))
  const completed = new Set(progress.completed)
  const met = new Set(catalog.chapters.flatMap(plan => plan.kind === 'bond' && plan.member && completed.has(plan.id) ? [plan.member] : []))
  const deployed = editionCrewDeployment(progress)
  return (member: string, bookAhead = false) => {
    const row = residents.get(member)
    if (!row || row.boarding !== 'aboard') return 'Finish boarding to meet aboard.'
    if (!bookAhead && (deployed.seats.has(member) || deployed.speakers.has(String(row.seat.speaker)))) return 'This crew member is deployed.'
    if (!met.has(member)) return 'Meet the Captain first.'
    return ''
  }
}

export function editionReservedWatch(progress: EditionProgress, watch: number, except?: string) {
  return Object.entries(progress.appointments ?? {}).some(([id, at]) =>
    id !== except && (at === watch || id.startsWith('ne-date-') && dateNight(at) === watch))
}
export const editionWeek = (watch: number) => Math.floor(watch / 21)

const dateNight = (watch: number) => watch + (watch % 3 === 0 ? 2 : 1)
export const editionRunDateNight = (run: EditionRun) => run.dateWatch === undefined ? undefined :
  run.dateWatch + (run.shoreDate ? 2 : 1)
const shoreBookingInstance = (chapter: string, watch: number) => chapter + ':booked:' + watch
export const editionRunDateInstance = (run: EditionRun) => run.pickedDate?.instance ??
  (run.shoreDate && run.dateWatch !== undefined ? shoreBookingInstance(run.chapter, run.dateWatch) : undefined)

function dateBlock(progress: EditionProgress, catalog: EditionCatalog, plan: EditionChapterPlan, contact: (id: string) => string) {
  const date = plan.date!
  if (!catalog.social || progress.socialWatch === undefined) return 'Dates are awaiting Story.'
  const unavailable = contact(date.seat)
  if (unavailable) return unavailable
  if (!progress.housing.assignments[date.seat]) return 'Assign this heroine a berth.'
  const standing = editionStanding(progress, date.seat)
  if (date.stage === 'true-love' ? standing !== 'true-love' : standing !== 'romance' && standing !== 'true-love') {
    return date.stage === 'true-love' ? 'Available after True Love.' : progress.captain ? 'Available after Dating.' : 'Available after Romance.'
  }
  if (progress.relationshipRun || Object.values(progress.runs).some(run => run.dateWatch !== undefined)) return 'Resume the visit in progress.'
  const port = progress.anchor ?? catalog.parties[0]?.world
  return port === plan.world ? '' : 'Available at another port.'
}

export function editionPickedDateBlock(loaded: LoadedEdition, progress: EditionProgress, chapter: string, venue: string) {
  const open = progress.runs[chapter]
  if (open) return !open.pickedDate || open.pickedDate.venue === venue ? '' : 'Resume the date at its recorded venue.'
  const plan = loaded.catalog.chapters.find(row => row.id === chapter)
  if (!plan?.date || !loaded.story.chapters[chapter] || !editionChapterAvailable(loaded, progress, plan)) return 'Awaiting Story.'
  if (plan.world !== venue) return 'This date does not use that venue.'
  if (Object.values(progress.runs).some(run => run.battle || run.bridge)) return 'Resume the operation in progress.'
  const now = editionRelationshipWatch(progress)
  const appointment = progress.appointments?.[chapter]
  return dateBlock(progress, loaded.catalog, plan, editionVisitContacts(progress, loaded.catalog)) ||
    dateQuotaBlock(progress, loaded.catalog, plan, now, appointment === now ? chapter : undefined) ||
    (progress.captain ? dateWatchBlock(progress, loaded.catalog, plan, now) : '')
}

export function startEditionPickedDate(loaded: LoadedEdition, progress: EditionProgress, chapter: string, venue: string, instance: string, art: SocialMediaPin | null = null) {
  if (progress.runs[chapter] || !/^[a-f0-9-]{36}$/.test(instance) ||
      progress.memories?.[chapter + ':' + instance] || editionPickedDateBlock(loaded, progress, chapter, venue)) return progress
  const now = editionRelationshipWatch(progress)
  const appointments = progress.appointments?.[chapter] === now ? { ...progress.appointments } : progress.appointments
  if (appointments && appointments !== progress.appointments) delete appointments[chapter]
  const shore = !!progress.captain && now % 3 === 0
  const run: EditionRun = { release: loaded.release.release, chapter, index: 0, flags: {}, victories: [],
    dateWatch: now, ...(shore ? { shoreDate: true } : {}), pickedDate: { instance, venue, art } }
  return { ...progress, appointments, ...(progress.captain ? dateWatchUse(now, shore, instance) : {}), runs: { ...progress.runs, [chapter]: run } }
}

function receiptWatch(progress: EditionProgress, receipt: EditionDateReceipt) {
  if (typeof receipt.watch === 'number' && Number.isSafeInteger(receipt.watch) && receipt.watch >= 0 && editionWeek(receipt.watch) === receipt.week) return receipt.watch
  const prefix = receipt.chapter + ':booked:'
  const watches = Object.entries(progress.memories ?? {}).flatMap(([key, memory]) => {
    if (!key.startsWith(prefix) || memory.chapter !== receipt.chapter || memory.release !== receipt.release || memory.outcome !== receipt.outcome) return []
    const text = key.slice(prefix.length)
    const watch = Number(text)
    return Number.isSafeInteger(watch) && String(watch) === text && watch >= 0 && editionWeek(watch) === receipt.week ? [watch] : []
  })
  return watches.length === 1 ? watches[0] : undefined
}

const dailyDate = (progress: EditionProgress, catalog: EditionCatalog, plan: EditionChapterPlan) =>
  !!progress.captain && !!catalog.social?.dailyDates?.includes(plan.id)

function dateQuotaBlock(progress: EditionProgress, catalog: EditionCatalog, plan: EditionChapterPlan, at: number, ignore?: string) {
  const seat = plan.date!.seat
  const daily = dailyDate(progress, catalog, plan)
  const period = daily ? (watch: number) => Math.floor(watch / 3) : editionWeek
  const receipt = progress.dateReceipts?.[seat]
  const settledAt = daily && receipt ? receiptWatch(progress, receipt) : undefined
  if (daily && receipt && settledAt === undefined && receipt.week >= editionWeek(at)) return 'An earlier date holds this week.'
  const settled = settledAt === undefined ? (receipt?.week ?? -1) >= editionWeek(at) : period(settledAt) >= period(at)
  const booked = [1, 2, 3].map(number => 'ne-date-' + seat + '-' + number).some(id => id !== ignore &&
    editionHasVisitBooking(progress, id) && period(progress.appointments![id]!) === period(at))
  return settled || booked ? `This heroine has a date ${daily ? 'today' : 'this week'}.` : ''
}

function dateWatchBlock(progress: EditionProgress, catalog: EditionCatalog, plan: EditionChapterPlan, at: number) {
  const now = editionRelationshipWatch(progress)
  if (!Number.isSafeInteger(at) || at < now || at > Number.MAX_SAFE_INTEGER - 2) return 'Dates start during a Free watch.'
  const { seat, stage, watch } = plan.date!
  const daily = dailyDate(progress, catalog, plan)
  const assigned = daily && EDITION_DUTIES.some(room => progress.engineering.duties?.[room] === seat &&
    editionProjectStatus(progress.engineering, room) === 'active')
  const shoreRoute = daily && watch === 'shore' && stage === 'romance'
  const shore = at === now && at % 3 === 0 && assigned && shoreRoute
  if (at % 3 !== 1 && !shore) return 'Dates start during a Free watch.'
  if (assigned && !shore) return shoreRoute ? 'Book shore leave during Duty.' : 'This heroine is assigned during Free watch.'
  if (shore) {
    if (Object.values(progress.runs).some(run => run.battle || run.bridge)) return 'Resume the operation in progress.'
    const deployed = editionCrewDeployment(progress)
    const present = editionRoster(catalog, progress.completed, progress.flags).filter(row =>
      row.boarding === 'aboard' && !deployed.seats.has(row.seat.id) && !deployed.speakers.has(String(row.seat.speaker))).map(row => row.seat.id)
    const staffed = editionWatchForecast(progress.engineering, 0, present).assigned
    const coverage = editionWatchForecast(progress.engineering, 0, present.filter(id => id !== seat)).assigned
    if (EDITION_DUTIES.some(room => staffed[room] === seat && !coverage[room])) return 'Her duty needs cover before shore leave.'
  }
  const quotaBlock = dateQuotaBlock(progress, catalog, plan, at, plan.id)
  if (quotaBlock) return quotaBlock
  const night = dateNight(at)
  const used = shore ? progress.shoreWatch === at : progress.freeWatch?.watch === at && progress.freeWatch.used
  if (used || progress.night?.watch === night && progress.night.used ||
      editionReservedWatch(progress, at, plan.id) || editionReservedWatch(progress, night, plan.id)) {
    return shore ? 'This shore release or Night is booked.' : 'This Free watch or Night is booked.'
  }
  return ''
}

const dateWatchUse = (watch: number, shore: boolean, dateInstance?: string) => ({
  ...(shore ? { shoreWatch: watch } : { freeWatch: { watch, used: 2 } }),
  night: { watch: dateNight(watch), used: 2, contacts: [], ...(dateInstance ? { dateInstance } : {}) },
})

const nextPhase = (watch: number, phase: number) => watch + (phase + 3 - watch % 3) % 3

function dateBookingWatches(progress: EditionProgress, catalog: EditionCatalog, plan: EditionChapterPlan) {
  const now = editionRelationshipWatch(progress)
  const first = nextPhase(now, 1)
  const watches = Array.from({ length: 7 }, (_, day) => first + day * 3)
  if (now % 3 === 0 && plan.date?.watch === 'shore' && dailyDate(progress, catalog, plan)) watches.unshift(now)
  return watches.filter(watch => watch !== progress.appointments?.[plan.id] && !dateWatchBlock(progress, catalog, plan, watch))
}

export function editionVisitBlock(progress: EditionProgress, catalog: EditionCatalog, plan: EditionChapterPlan, booking = false,
  contactBlock = editionVisitContacts(progress, catalog), at?: number) {
  if (progress.runs[plan.id]) return booking ? 'Resume the visit in progress.' : ''
  const now = editionRelationshipWatch(progress)
  if (plan.date) {
    const block = dateBlock(progress, catalog, plan, contactBlock)
    if (block) return block
    if (!booking && progress.appointments?.[plan.id] !== now) return 'Open this date at its booked time.'
    if (!booking || at !== undefined) return dateWatchBlock(progress, catalog, plan, at ?? now)
    return dateBookingWatches(progress, catalog, plan).length ? '' : 'No eligible date in the next week.'
  }
  if (!editionReady(plan, catalog, progress.completed, progress.flags)) return 'Finish the required visits or chapters first.'
  const cast = plan.duet?.members ?? (plan.member ? [plan.member] : plan.cast === 'any' ? [] : plan.cast)
  if (!cast.length) return 'This visit has no assigned crew.'
  for (const id of cast) {
    const block = contactBlock(id, booking && progress.socialWatch !== undefined)
    if (block) return block
  }
  if (plan.member && editionRapportRank(progress.rapport?.[plan.member] ?? 0) < 1) return 'Reach relationship rank 1.'
  if (plan.member && !progress.housing.assignments[plan.member]) return 'Assign this resident a berth.'
  if (plan.duet && cast.some(id => editionRapportRank(progress.rapport?.[id] ?? 0) < 2)) return 'Both crew members need relationship rank 2.'
  if (plan.duet && cast.some(id => !progress.housing.assignments[id])) return 'Both crew members need assigned berths.'
  if (!booking && now % 3 !== 2) return 'Available during Night.'
  if (!booking && editionNightUsage(progress).used > 0) return 'The next long visit is available tomorrow night.'
  if (!booking && editionReservedWatch(progress, now, plan.id)) return 'This Night already has a booked visit.'
  return ''
}

export function editionAcceptRun(progress: EditionProgress, run: EditionRun, plan: EditionChapterPlan, catalog?: EditionCatalog): EditionProgress {
  const previous = progress.runs[run.chapter]
  if (previous) return progress
  if (!editionVisitKind(plan)) return { ...progress, runs: { ...progress.runs, [run.chapter]: run } }
  if (catalog && editionVisitBlock(progress, catalog, plan)) return progress
  const appointments = { ...progress.appointments }
  delete appointments[run.chapter]
  if (plan.date) {
    if (!catalog) return progress
    const watch = editionRelationshipWatch(progress)
    const shore = watch % 3 === 0
    const dated: EditionRun = { ...run, dateWatch: watch, ...(shore ? { shoreDate: true } : {}) }
    return { ...progress, appointments, ...dateWatchUse(watch, shore, shore ? shoreBookingInstance(run.chapter, watch) : undefined),
      runs: { ...progress.runs, [run.chapter]: dated } }
  }
  const night = editionNightUsage(progress)
  if (night.watch % 3 !== 2 || night.used) return progress
  return { ...progress, night: { ...night, used: 2 }, appointments, runs: { ...progress.runs, [run.chapter]: run } }
}

export function editionCanShortContact(progress: EditionProgress, catalog: EditionCatalog, id: string, contact = editionVisitContacts(progress, catalog)) {
  const night = editionNightUsage(progress)
  const day = Math.floor(night.watch / 3)
  return night.watch % 3 === 2 && night.used < 2 && !night.contacts.includes(id) && !editionReservedWatch(progress, night.watch) && !contact(id) &&
    (progress.socialWatch === undefined || progress.talkDay?.[id] !== day &&
      !catalog.relationships?.profiles[id]?.some(activity => activity.kind === 'talk'))
}

export function editionShortContact(progress: EditionProgress, catalog: EditionCatalog, id: string): EditionProgress {
  if (!editionCanShortContact(progress, catalog, id)) return progress
  const night = editionNightUsage(progress)
  const day = Math.floor(night.watch / 3)
  return { ...progress, night: { ...night, used: night.used + 1, contacts: [...night.contacts, id] },
    ...(progress.socialWatch === undefined ? {} : { talkDay: { ...progress.talkDay, [id]: day } }),
    rapport: { ...progress.rapport, [id]: (progress.rapport?.[id] ?? 0) + 5 } }
}

function nextRelationshipNight(watch: number) {
  return nextPhase(watch, 2)
}

function canBookNight(progress: EditionProgress, id: string, night: number) {
  const now = editionRelationshipWatch(progress)
  return Number.isSafeInteger(night) && night >= now && night % 3 === 2 &&
    !(progress.night?.watch === night && progress.night.used) && !editionReservedWatch(progress, night, id)
}

export function editionBookingNights(progress: EditionProgress, id: string) {
  const first = nextRelationshipNight(editionRelationshipWatch(progress))
  return Array.from({ length: 7 }, (_, index) => first + index * 3)
    .filter(night => night !== progress.appointments?.[id] && canBookNight(progress, id, night))
}

export function editionVisitSlots(progress: EditionProgress, catalog: EditionCatalog, plan: EditionChapterPlan,
  contacts = editionVisitContacts(progress, catalog)) {
  if (!plan.date) return editionBookingNights(progress, plan.id)
  if (progress.runs[plan.id] || dateBlock(progress, catalog, plan, contacts)) return []
  return dateBookingWatches(progress, catalog, plan)
}

export function editionScheduleVisit(progress: EditionProgress, loaded: LoadedEdition, plan: EditionChapterPlan, requestedWatch?: number) {
  if (!editionVisitKind(plan) || !loaded.story.chapters[plan.id] || progress.completed.includes(plan.id) ||
      editionVisitBlock(progress, loaded.catalog, plan, true)) return progress
  const prior = progress.appointments?.[plan.id]
  if (requestedWatch !== undefined || plan.date) {
    if (requestedWatch === undefined && editionHasVisitBooking(progress, plan.id)) return progress
    const slots = editionVisitSlots(progress, loaded.catalog, plan)
    const next = requestedWatch ?? slots[0]
    if (next === undefined || prior === next || !slots.includes(next)) return progress
    return { ...progress, appointments: { ...progress.appointments, [plan.id]: next } }
  }
  if (editionHasVisitBooking(progress, plan.id)) return progress
  let next = nextRelationshipNight(editionRelationshipWatch(progress))
  while (Number.isSafeInteger(next) && !canBookNight(progress, plan.id, next)) next += 3
  if (!Number.isSafeInteger(next)) return progress
  return { ...progress, appointments: { ...progress.appointments, [plan.id]: next } }
}

export function editionCancelVisit(progress: EditionProgress, id: string) {
  if (progress.appointments?.[id] === undefined) return progress
  const appointments = { ...progress.appointments }
  delete appointments[id]
  return { ...progress, appointments }
}

export function recordEditionGroundVictory(progress: EditionProgress, run: EditionRun, act: EditionChapterPlan['act']): EditionProgress {
  const battle = run.battle
  if (!battle || progress.groundWins?.includes(battle.mission) || act === 'prologue') return progress
  const replay = replayBattle(battle.input, battle.actions)
  if (replay.error || replay.state.result?.winner !== 'squad') return progress
  const xp = { ...progress.xp }
  const recovery = { ...progress.recovery }
  const final = new Map(replay.state.units.map(unit => [unit.id, unit]))
  for (const unit of battle.input.units) if (unit.side === 'squad' && unit.ref) {
    xp[unit.ref.id] = (xp[unit.ref.id] ?? 0) + CAMPAIGN_ACT_XP[{ I: 1, II: 2, III: 3, IV: 4 }[act] as 1 | 2 | 3 | 4]
    const hp = final.get(unit.id)
    if (act !== 'I' && hp && (hp.status === 'down' || hp.status === 'out')) recovery[unit.ref.id] = 2
  }
  const workshop = addEditionMaterials(progress.workshop ?? freshEditionWorkshop(), editionGroundMaterials(act))
  return { ...progress, xp, workshop, ...(Object.keys(recovery).length ? { recovery } : {}), groundWins: [...(progress.groundWins ?? []), battle.mission] }
}

export function finishEditionGround(progress: EditionProgress, expected: EditionBattleRun, chapter: Chapter, plan: EditionChapterPlan,
  catalog: EditionCatalog) {
  const run = progress.runs[plan.id]
  if (run?.battle !== expected || expected.result !== 'squad') return progress
  const awarded = recordEditionGroundVictory(progress, run, plan.act)
  if (awarded === progress) {
    if (plan.act !== 'prologue' && !progress.groundWins?.includes(expected.mission)) return progress
    const replay = replayBattle(expected.input, expected.actions)
    if (replay.error || replay.state.result?.winner !== 'squad') return progress
  }
  const next = { ...run, battle: undefined, victories: [...new Set([...run.victories, expected.mission])] }
  return advanceEditionChapter(awarded, next, chapter, plan, catalog)
}

export function advanceEditionChapter(progress: EditionProgress, run: EditionRun, chapter: Chapter, plan: EditionChapterPlan, catalog?: EditionCatalog): EditionProgress {
  const completed = progress.completed.includes(chapter.id)
  const repairing = plan.kind === 'aboard' && plan.flags.some(flag => !progress.flags.includes(flag))
  const current = progress.runs[chapter.id]
  if (current?.index !== run.index || current.release !== run.release || current.dateWatch !== run.dateWatch ||
      current.pickedDate?.instance !== run.pickedDate?.instance || (completed && !repairing) || run.battle || run.bridge) return progress
  if (progress.socialWatch !== undefined && editionTracksMemory(plan) && (run.index === 0 || current.memoryScenes?.length === run.index)) {
    run = { ...run, memoryScenes: [...(current.memoryScenes ?? []), encodeEditionAnswers(editionSceneAnswers(current))] }
  }
  const scenes = editionChapterScenes(chapter)
  if (run.index + 1 < scenes.length) return { ...progress, runs: { ...progress.runs, [chapter.id]: { ...run, index: run.index + 1, sceneAnswers: undefined } } }
  const { [chapter.id]: _, ...runs } = progress.runs
  if (plan.ending && run.flags[plan.ending.defer] === true) {
    if (plan.flags.some(flag => run.flags[flag])) return progress
    const flags = progress.flags.includes(plan.ending.defer) ? progress.flags : [...progress.flags, plan.ending.defer]
    return finishEditionVisitJournal({ ...progress, runs, flags }, run, plan, catalog, true)
  }
  if (plan.flags.some(flag => !run.flags[flag]) || chapter.missions.some(mission => !run.victories.includes(mission.id))) return progress
  if (plan.date) return finishEditionDate({ ...progress, runs }, run, plan.date)
  if (plan.duet && plan.duet.yes.some(flag => run.flags[flag] !== true)) return finishEditionVisitJournal({ ...progress, runs }, run, plan, catalog, true)
  const nightFlags = plan.kind === 'night' && plan.member ? EDITION_NIGHT_OUTCOMES.map(outcome => editionNightFlag(plan.member!, outcome)) : []
  if (nightFlags.length) {
    const outcomes = EDITION_NIGHT_OUTCOMES.filter(outcome => run.flags[editionNightFlag(plan.member!, outcome)] === true)
    if (outcomes.length !== 1 || !editionNightOutcomes(plan).includes(outcomes[0]!)) return progress
  }
  const flags = new Set(progress.flags.filter(flag => !nightFlags.includes(flag) && flag !== plan.ending?.defer))
  for (const [flag, set] of Object.entries(run.flags)) {
    if (set) flags.add(flag)
    else flags.delete(flag)
  }
  const boardingReleases = plan.kind === 'aboard' ? { ...progress.boardingReleases, [chapter.id]: run.release } : progress.boardingReleases
  const rapport = plan.kind === 'bond' && plan.member && run.rapport
    ? { ...progress.rapport, [plan.member]: (progress.rapport?.[plan.member] ?? 0) + run.rapport } : progress.rapport
  const next = { ...progress, runs, rapport, completed: completed ? progress.completed : [...progress.completed, chapter.id], flags: [...flags], boardingReleases }
  if (plan.kind === 'aboard' && progress.captain && catalog && !canonicalHasBoarded(catalog, progress) && canonicalHasBoarded(catalog, next)) {
    return { ...next, place: 'decks' }
  }
  return finishEditionVisitJournal(next, run, plan, catalog, plan.kind === 'night' && !!plan.member &&
    run.flags[editionNightFlag(plan.member, 'declined')] === true)
}
