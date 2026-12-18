import { editionBridgeCrew, editionChapterScenes, EDITION_LABELS, type CommandStation, type EditionChapterPlan, type EditionRelationshipActivity,
  type EditionBridgeReadiness, type EditionSeat, type EditionStanding, type ShieldSection } from '@cyber/domain'
import type { UnitInput } from '@cyber/battle'
import type { LoadedEdition } from './load'
import { editionNightUsage, editionRelationshipWatch, editionVisitContacts, type EditionProgress, type EditionRun } from './progress'

export interface EditionRelationshipRun {
  seat: string
  chapter: string
  release: string
  index: number
  answers: number[]
  scenes: string[]
  startedWatch?: number
  refundable?: true
  accepted?: true
  rapport?: number
}
export interface EditionMemory {
  release: string
  chapter: string
  scenes: string[]
  title?: string
  participants?: string[]
  declined?: true
}
export interface EditionRest {
  untilDay: number
  ground?: true
  bridge?: true
}
export interface EditionReadiness {
  core?: true
  charge?: true
}

const freePhase = 1
const nightPhase = 2
const allowance = 2
const dayOf = (watch: number) => Math.floor(watch / 3)
const milestoneDefaults = { trusted: 100, romance: 60, 'true-love': 150 } as const
const currentDay = (progress: EditionProgress) => dayOf(editionRelationshipWatch(progress))
const claimsOf = (progress: EditionProgress, seat: string) => progress.relationships?.[seat]

export function editionStanding(progress: EditionProgress, seat: string): EditionStanding {
  const claims = claimsOf(progress, seat)
  return claims?.['true-love'] ? 'true-love' : claims?.romance ? 'romance' : claims?.trusted ? 'trusted' : 'crew'
}

export const editionStandingLabel: Record<EditionStanding, string> = {
  crew: 'Crew bond', trusted: 'Deep trust', romance: 'Partners', 'true-love': 'True Love',
}

export function editionActivityBlock(progress: EditionProgress, loaded: LoadedEdition, seat: string, activity: EditionRelationshipActivity, contacts = editionVisitContacts(progress, loaded.catalog)) {
  if (progress.relationshipRun) return 'Resume the conversation in progress.'
  const contact = contacts(seat)
  if (contact) return contact
  const chapter = loaded.story.chapters[activity.chapter]
  if (!chapter || !chapter.needs.every(id => progress.completed.includes(id))) return 'Finish the required chapter first.'
  const score = progress.rapport?.[seat] ?? 0
  const claims = claimsOf(progress, seat)
  if (activity.kind !== 'talk') {
    if (claims?.[activity.kind]) return 'Complete'
    if (activity.kind === 'true-love') {
      if (!claims?.romance) return 'Confirm the relationship first.'
      const night = loaded.catalog.chapters.find(plan => plan.kind === 'night' && plan.member === seat)
      if (!night || !progress.completed.includes(night.id)) return 'Complete the first personal Night Visit.'
    }
    const threshold = Math.max(activity.threshold, milestoneDefaults[activity.kind])
    if (threshold > score) return 'Earn ' + (threshold - score) + ' more rapport.'
    if (progress.milestoneDay?.[activity.chapter] === currentDay(progress)) return 'You can revisit this on another day.'
  } else {
    if (activity.threshold > score) return 'Build more rapport first.'
    if (progress.talkDay?.[seat] === currentDay(progress)) return 'You already talked today.'
  }
  if (activity.standing && editionStanding(progress, seat) !== activity.standing) return 'Available at a different bond stage.'
  const port = progress.anchor ?? loaded.catalog.parties[0]?.world
  if (activity.ports && (!port || !activity.ports.includes(port))) return 'Available at another port.'
  const watch = editionRelationshipWatch(progress)
  const phase = watch % 3
  if (activity.watch ? phase !== (activity.watch === 'free' ? freePhase : nightPhase) : phase === 0) return 'Available during ' + (activity.watch === 'night' ? 'Night.' : 'Free watch.')
  const used = phase === nightPhase ? editionNightUsage(progress).used : progress.freeWatch?.watch === watch ? progress.freeWatch.used : 0
  if (used >= allowance || phase === nightPhase && Object.values(progress.appointments ?? {}).includes(watch)) return 'This watch is booked.'
  return ''
}

export function editionActivities(progress: EditionProgress, loaded: LoadedEdition, seat: string,
  contacts = editionVisitContacts(progress, loaded.catalog)) {
  const rows = loaded.catalog.relationships?.profiles[seat] ?? []
  const talks = rows.filter(row => row.kind === 'talk')
  const ready = talks.filter(talk => !editionActivityBlock(progress, loaded, seat, talk, contacts))
  const fitting = ready.length ? ready : talks
  const specificity = (talk: EditionRelationshipActivity) => Number(!!talk.ports) + Number(!!talk.watch) + Number(!!talk.standing) +
    Number(Boolean(loaded.story.chapters[talk.chapter]?.needs.length))
  const mostSpecific = Math.max(...fitting.map(specificity))
  const pool = fitting.filter(talk => specificity(talk) === mostSpecific)
  const seed = [...seat].reduce((total, letter) => (Math.imul(31, total) + letter.charCodeAt(0)) >>> 0, currentDay(progress))
  return [...(pool.length ? [pool[seed % pool.length]!] : []), ...rows.filter(row => row.kind !== 'talk')]
}

export function editionReadyConversations(progress: EditionProgress, loaded: LoadedEdition) {
  const contacts = editionVisitContacts(progress, loaded.catalog)
  return loaded.catalog.parties.flatMap(party => party.seats.flatMap(seat => {
    if (contacts(seat.id) || !loaded.catalog.relationships?.profiles[seat.id]) return []
    return editionActivities(progress, loaded, seat.id, contacts)
      .filter(activity => !editionActivityBlock(progress, loaded, seat.id, activity, contacts))
      .map(activity => ({ seat, activity }))
  })).sort((a, b) => Number(a.activity.kind === 'talk') - Number(b.activity.kind === 'talk'))
}

export function beginEditionRelationship(progress: EditionProgress, loaded: LoadedEdition, seat: string, chapter: string): EditionProgress {
  const activity = editionActivities(progress, loaded, seat).find(row => row.chapter === chapter)
  if (progress.socialWatch === undefined || !activity || editionActivityBlock(progress, loaded, seat, activity)) return progress
  const watch = editionRelationshipWatch(progress)
  const night = editionNightUsage(progress)
  const day = currentDay(progress)
  const isTalk = activity.kind === 'talk'
  const budget = watch % 3 === nightPhase ? { night: { ...night, used: night.used + 1,
    contacts: isTalk ? [...night.contacts, seat] : night.contacts } } :
    { freeWatch: { watch, used: (progress.freeWatch?.watch === watch ? progress.freeWatch.used : 0) + 1 } }
  return { ...progress, ...budget,
    ...(activity.kind === 'talk' ? { talkDay: { ...progress.talkDay, [seat]: day } } :
      { milestoneDay: { ...progress.milestoneDay, [chapter]: day } }),
    relationshipRun: { seat, chapter, release: loaded.release.release, index: 0, answers: [], scenes: [], startedWatch: watch,
      ...(isTalk ? {} : { refundable: true }) } }
}

const validAnswer = (answer: number) => Number.isSafeInteger(answer) && answer >= 0 && answer < 100
export const encodeEditionAnswers = (answers: readonly number[]) => String.fromCharCode(...answers.slice(0, 500).map(answer => 48 + answer))
export const decodeEditionAnswers = (encoded: string) => Array.from(encoded, answer => answer.charCodeAt(0) - 48)
const validScene = (scene: unknown): scene is string =>
  typeof scene === 'string' && scene.length <= 500 && decodeEditionAnswers(scene).every(validAnswer)

function sameRun(a: EditionRelationshipRun | undefined, b: EditionRelationshipRun) {
  return a?.chapter === b.chapter && a.release === b.release && a.seat === b.seat && a.index === b.index && a.startedWatch === b.startedWatch
}

export function saveEditionRelationshipAnswers(progress: EditionProgress, expected: EditionRelationshipRun, answers: number[]) {
  const run = progress.relationshipRun
  if (!run || !sameRun(run, expected) || answers.length > 500 || answers.length <= run.answers.length || !answers.every(validAnswer)) return progress
  return { ...progress, relationshipRun: { ...run, answers } }
}

function releaseMilestoneTime(progress: EditionProgress, run: EditionRelationshipRun): EditionProgress {
  const watch = run.startedWatch
  if (!run.refundable || watch === undefined || watch !== editionRelationshipWatch(progress)) return progress
  if (watch % 3 === nightPhase && progress.night?.watch === watch && progress.night.used > 0) {
    return { ...progress, night: { ...progress.night, used: progress.night.used - 1 } }
  }
  if (watch % 3 === freePhase && progress.freeWatch?.watch === watch && progress.freeWatch.used > 0) {
    return { ...progress, freeWatch: { ...progress.freeWatch, used: progress.freeWatch.used - 1 } }
  }
  return progress
}

export function endEditionRelationship(progress: EditionProgress, chapter: string): EditionProgress {
  const run = progress.relationshipRun
  if (!run || run.chapter !== chapter) return progress
  return releaseMilestoneTime({ ...progress, relationshipRun: undefined }, run)
}

export function finishEditionRelationshipScene(progress: EditionProgress, loaded: LoadedEdition, expected: EditionRelationshipRun,
  flags: Record<string, boolean>, rapport: number): EditionProgress {
  const run = progress.relationshipRun
  if (!run || !sameRun(run, expected) || loaded.release.release !== run.release) return progress
  const chapter = loaded.story.chapters[run.chapter]
  const activity = loaded.catalog.relationships?.profiles[run.seat]?.find(entry => entry.chapter === run.chapter)
  if (!chapter || !activity) return progress
  const scenes = [...run.scenes, encodeEditionAnswers(run.answers)]
  const total = (run.rapport ?? 0) + Math.max(0, Math.min(15, Math.floor(rapport)))
  const accepted = run.accepted || !!activity.accept && flags[activity.accept] === true
  if (run.index + 1 < editionChapterScenes(chapter).length) return { ...progress, relationshipRun: {
    ...run, index: run.index + 1, answers: [], scenes, rapport: total, ...(accepted ? { accepted: true } : {}),
  } }
  const declined = activity.kind !== 'talk' && !accepted
  const receipt: EditionMemory = { chapter: run.chapter, release: run.release, scenes, title: activity.title, participants: [run.seat],
    ...(declined ? { declined: true } : {}) }
  const key = declined ? run.chapter + ':declined' : run.chapter
  const next: EditionProgress = { ...progress, relationshipRun: undefined,
    memories: progress.memories?.[key] ? progress.memories : { ...progress.memories, [key]: receipt } }
  if (activity.kind === 'talk') return { ...next, rapport: { ...progress.rapport, [run.seat]: (progress.rapport?.[run.seat] ?? 0) + Math.max(5, Math.min(15, total)) } }
  if (declined) return releaseMilestoneTime(next, run)
  return { ...next, relationships: { ...progress.relationships, [run.seat]: { ...claimsOf(progress, run.seat), [activity.kind]: true } } }
}

export const editionTracksMemory = (plan: EditionChapterPlan) =>
  ['bond', 'night', 'shared', 'duet', 'ship'].includes(plan.kind)

export function finishEditionVisitJournal(progress: EditionProgress, run: EditionRun, plan: EditionChapterPlan,
  catalog: LoadedEdition['catalog'] | undefined, declined = false): EditionProgress {
  if (progress.socialWatch === undefined) return progress
  const key = declined ? run.chapter + ':declined' : run.chapter
  const participants = plan.duet?.members ?? (plan.member ? [plan.member] : plan.cast === 'any' ? [] : plan.cast)
  const memory = run.memoryScenes && !progress.memories?.[key] ? { ...progress.memories, [key]: {
    chapter: run.chapter, release: run.release, scenes: run.memoryScenes, title: EDITION_LABELS[plan.kind], participants,
    ...(declined ? { declined: true as const } : {}),
  } } : progress.memories
  const reward = catalog?.relationships?.rest[run.chapter]
  const earnedRest = !declined && reward && run.restCompleted === true && run.flags[reward.flag] === true && !progress.restGranted?.includes(run.chapter)
  if (!earnedRest) return memory === progress.memories ? progress : { ...progress, memories: memory }
  const untilDay = currentDay(progress) + 1
  const before = progress.rest?.[reward.seat]
  const rest = before && before.untilDay > untilDay ? progress.rest : { ...progress.rest, [reward.seat]: { untilDay } }
  return { ...progress, memories: memory, rest, restGranted: [...(progress.restGranted ?? []), run.chapter] }
}

function hasRest(progress: EditionProgress, seat: string, lane: 'ground' | 'bridge') {
  const rest = progress.rest?.[seat]
  return !!rest && !rest[lane] && rest.untilDay >= currentDay(progress)
}
const hasBond = (progress: EditionProgress, seat: string) => !!(claimsOf(progress, seat)?.trusted || claimsOf(progress, seat)?.['true-love'])

export function editionGroundReadiness(progress: EditionProgress, seats: string[]) {
  return Object.fromEntries(seats.flatMap(seat => {
    const core = hasBond(progress, seat)
    const charge = hasRest(progress, seat, 'ground')
    return core || charge ? [[seat, { ...(core ? { core: true as const } : {}), ...(charge ? { charge: true as const } : {}) }]] : []
  })) as Record<string, EditionReadiness>
}

export function applyEditionGroundReadiness(unit: UnitInput, bonus?: EditionReadiness): UnitInput {
  if (!bonus) return unit
  return { ...unit, ...(bonus.core ? { loadout: { ...unit.loadout, core: { ...unit.loadout.core, hp: (unit.loadout.core.hp ?? 0) + 1 } } } : {}),
    ...(bonus.charge ? { initialCharge: 2 } : {}) }
}

export function editionBridgeReadiness(progress: EditionProgress, seats: EditionSeat[], assignments?: Partial<Record<CommandStation, string>>): EditionBridgeReadiness {
  const officers = Object.entries(editionBridgeCrew(seats, assignments)) as [CommandStation, EditionSeat][]
  const bond = officers.find(([, seat]) => hasBond(progress, seat.id))
  const rest = officers.find(([, seat]) => hasRest(progress, seat.id, 'bridge'))
  const section: ShieldSection = bond?.[0] === 'engineering' || bond?.[0] === 'shields' ? 'aft' : 'fore'
  return { ...(bond ? { bond: { name: bond[1].name, section } } : {}),
    ...(rest ? { rest: { name: rest[1].name, seat: rest[1].id, section: section === 'fore' ? 'aft' : 'fore' } } : {}) }
}

export function consumeEditionRest(progress: EditionProgress, seats: string[], lane: 'ground' | 'bridge') {
  const spent = seats.filter(id => hasRest(progress, id, lane))
  if (!spent.length) return progress
  const rest = { ...progress.rest }
  for (const seat of spent) rest[seat] = { ...rest[seat]!, [lane]: true }
  return { ...progress, rest }
}

const asRecord = (value: unknown) => value && typeof value === 'object' && !Array.isArray(value) ? Object.entries(value) : []
const index = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
export function parseEditionRelationshipState(value: EditionProgress): Partial<EditionProgress> {
  const run = value.relationshipRun
  const optional = <T>(key: string, input: T | undefined) => input === undefined ? {} : { [key]: input }
  const dayRecord = (record: unknown) => Object.fromEntries(asRecord(record).filter(([, day]) => index(day)))
  const validRun = run && typeof run.seat === 'string' && typeof run.chapter === 'string' && typeof run.release === 'string' &&
    index(run.index) && Array.isArray(run.answers) && run.answers.length <= 500 && run.answers.every(validAnswer) &&
    Array.isArray(run.scenes) && run.scenes.length === run.index && run.scenes.every(validScene)
  const relationshipRun = validRun ? { ...run, accepted: run.accepted === true ? true as const : undefined,
    rapport: index(run.rapport) ? run.rapport : 0, startedWatch: index(run.startedWatch) ? run.startedWatch : undefined,
    refundable: run.refundable === true ? true as const : undefined } : undefined
  return {
    ...(value.relationshipRun === undefined ? {} : { relationshipRun }),
    ...(value.freeWatch === undefined ? {} : { freeWatch: index(value.freeWatch?.watch) && index(value.freeWatch?.used) &&
      value.freeWatch.used <= allowance ? value.freeWatch : undefined }),
    ...optional('talkDay', value.talkDay === undefined ? undefined : dayRecord(value.talkDay)),
    ...optional('milestoneDay', value.milestoneDay === undefined ? undefined : dayRecord(value.milestoneDay)),
    ...optional('relationships', value.relationships === undefined ? undefined : Object.fromEntries(asRecord(value.relationships).map(([id, row]) =>
      [id, Object.fromEntries(asRecord(row).filter(([key, value]) => Object.hasOwn(milestoneDefaults, key) && value === true))]))),
    ...optional('rest', value.rest === undefined ? undefined : Object.fromEntries(asRecord(value.rest).flatMap(([id, entry]) => {
      const row = entry as EditionRest | null
      return row && index(row.untilDay) ? [[id, { untilDay: row.untilDay, ...(row.ground === true ? { ground: true } : {}), ...(row.bridge === true ? { bridge: true } : {}) }]] : []
    }))),
    ...optional('restGranted', value.restGranted === undefined ? undefined : Array.isArray(value.restGranted) ? value.restGranted.filter(id => typeof id === 'string') : []),
    ...optional('memories', value.memories === undefined ? undefined : Object.fromEntries(asRecord(value.memories).filter(([, entry]) => {
      const row = entry as EditionMemory | null
      return row && typeof row.release === 'string' && typeof row.chapter === 'string' &&
        Array.isArray(row.scenes) && row.scenes.length <= 41 && row.scenes.every(validScene) &&
        (row.title === undefined || typeof row.title === 'string' && row.title.length <= 80) &&
        (row.participants === undefined || Array.isArray(row.participants) && row.participants.length <= 10 && row.participants.every(id => typeof id === 'string'))
    }))),
  }
}
