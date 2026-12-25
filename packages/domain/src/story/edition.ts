import type { BattleMap, Objective, Role } from '@cyber/battle'
import type { Tastes } from '../cabins/cabins'
import type { PostKind } from '../ship/duties'
import type { Chapter, Mission, Speaker } from './types'
import type { EditionSortie } from './edition-sortie'
import type { EditionDate, EditionRelationships, EditionSocial } from './edition-relationships'
import type { Look } from '../looks'
import type { CommandOrder } from '../ship/command'
import type { CampaignReleaseFile, CombatSpriteLoadout } from './campaign'

export const EDITION_POINTER = 'edition/selected.json'
export const EDITION_ART_PATH = /^edition\/art\/[a-f0-9]{64}\.png$/
export interface EditionArtFile { path: string; bytes: number; sha256: string }
export interface EditionPortraitArt {
  neutral: EditionArtFile
  expressions: { emote: string; file: EditionArtFile; at?: { x: number; y: number } }[]
}
export interface EditionSceneArt {
  backdrop?: EditionArtFile
  cuts?: { step: string; timing: 'before' | 'after'; image?: EditionArtFile; portraits?: 'show' | 'hide' }[]
}
export type EditionBridgeArtCue = 'entry' | CommandOrder | 'emitter-disabled' | 'secured' | 'lost'
export interface EditionFixedSprite {
  actor: string
  side: 'squad' | 'enemy'
  mission?: string
  character: string
  manifest: CampaignReleaseFile
  pages: (CampaignReleaseFile & { file: string })[]
  set: Pick<CombatSpriteLoadout, 'set' | 'attacks' | 'medic'>
}
export interface EditionNativeScenery {
  locations?: { world: string; place: string }[]
  scenes?: { chapter: string; scene: string }[]
  bridge?: { sortie: string; cue: 'entry' | 'secured' }[]
  boards?: { chapter: string; mission: string }[]
}
export interface EditionPresentation {
  backgrounds: Record<string, EditionArtFile>
  scenes: Record<string, EditionSceneArt>
  portraits: Record<string, Partial<Record<Look, EditionPortraitArt>>>
  bridge: Record<string, Partial<Record<EditionBridgeArtCue, EditionArtFile>>>
  boards?: Record<string, EditionArtFile>
  sprites?: EditionFixedSprite[]
  nativeScenery?: EditionNativeScenery
}

export function editionBridgeArt(presentation: EditionPresentation | undefined, sortie: string, cue: EditionBridgeArtCue) {
  if (presentation?.nativeScenery?.bridge?.some(row => row.sortie === sortie && row.cue === cue)) return undefined
  const cuts = presentation?.bridge[sortie]
  return cuts?.[cue] ?? cuts?.entry
}

export function editionPresentationFiles(presentation: EditionPresentation): EditionArtFile[] {
  return [
    ...Object.values(presentation.backgrounds),
    ...Object.values(presentation.scenes).flatMap(scene => [
      ...(scene.backdrop ? [scene.backdrop] : []), ...(scene.cuts?.flatMap(cut => cut.image ? [cut.image] : []) ?? []),
    ]),
    ...Object.values(presentation.portraits).flatMap(looks => Object.values(looks).flatMap(look => [
      look.neutral, ...look.expressions.map(expression => expression.file),
    ])),
    ...Object.values(presentation.bridge).flatMap(cues => Object.values(cues)),
    ...Object.values(presentation.boards ?? {}),
  ]
}
export const EDITION_ARCHIVE = /^edition\/releases\/[a-z0-9][a-z0-9-]{0,63}\.json$/
export const EDITION_ARCHIVE_REQUEST = /^edition\/releases\/([a-z0-9][a-z0-9-]{0,63})\.([a-f0-9]{64})\.json$/
export const EDITION_PAYLOAD = /^edition\/files\/pack\.[a-f0-9]{64}\.json$/
export const EDITION_BOARDS = ['uma', 'gen', 'group-4', 'group-3', 'group-5'] as const
export const EDITION_CANON_BOARDS = ['group-1', 'group-2', 'group-4', 'group-3', 'group-5'] as const
export const EDITION_ACT_I = ['strike', 'collared', 'lieutenant'] as const
export const EDITION_LABELS = {
  home: 'Home', errand: 'Errand', reunion: 'Reunion',
  strike: 'First Strike', collared: 'Break the Collar', lieutenant: 'Drive Off the Lieutenant', aboard: 'Board the Homestretch',
  ship: 'First Days Aboard', bond: 'Meet the Captain', 'capital-op': 'Capital Operation', 'capital-settle': 'Capital Settlement',
  reveal: 'The Reveal', crossing: 'The Crossing', reach: 'Expedition Landing', end: 'Expedition Battle',
  homecoming: 'Homecoming', node: 'Capital Node', concord: 'The Concord', hush: 'The Hush', lark: 'Lark',
  prism: 'Ship Sign', 'true-ending': 'Lark Epilogue', 'personal-ending': 'Personal Ending',
  night: 'Night Visit', shared: 'Shared Evening', duet: 'Two-Uma Visit', date: 'Date',
} as const

export type EditionKind = keyof typeof EDITION_LABELS
export type EditionBoard = typeof EDITION_BOARDS[number] | typeof EDITION_CANON_BOARDS[number]

export type EditionRomance = 'yes' | 'ineligible' | 'adult-canon'

/** The first edition omitted the field. Current packs use explicit courtship eligibility. */
export function editionAllowsCourtship(eligibility: EditionRomance | undefined): boolean {
  return eligibility === undefined || eligibility === 'yes' || eligibility === 'adult-canon'
}

/** Both published roster layouts remain readable so an archived chapter can reopen. */
export function editionRosterShape(parties: number) {
  const waves = parties === 40 ? 4 : parties === 50 ? 5 : undefined
  if (!waves) return
  return { waves, systems: 5, parties, partiesPerSystem: waves * 2, pairs: parties / 2,
    chapters: waves === 4 ? 1140 : 1420, outfits: waves === 4 ? 32 : 50,
    enemies: 15 + waves * 15, visits: waves === 4 ? 410 : undefined }
}

export interface EditionSeat {
  canonId?: string
  keywords?: readonly string[]
  id: string
  board: EditionBoard
  speaker: Speaker
  name: string
  role: Role
  job: PostKind
  romance?: EditionRomance
  tastes?: Tastes
}

export interface EditionParty {
  number: number
  system: string
  world: string
  place?: string
  name?: string
  wave: number
  pair: string
  sister: number
  leader: string
  seats: EditionSeat[]
}

export interface EditionPair {
  id: string
  system: string
  parties: [number, number]
  seats: string[]
  aboard: string
  flags: [string, string]
}

export interface EditionEnemy {
  people: string
  system: string
  rank: 'queen' | 'general' | 'lieutenant'
  slug?: string
  name?: string
  party?: number
  pair?: string
}

export interface EditionChapterPlan {
  id: string
  act: 'prologue' | 'I' | 'II' | 'III' | 'IV'
  stage: 'ne1' | 'ne2' | 'ne3' | 'ne4'
  kind: EditionKind
  party?: number
  pair?: string
  member?: string
  romance?: EditionRomance
  duet?: { id: string; members: [string, string]; yes: [string, string] }
  date?: EditionDate
  ending?: { title: string; standing: 'trusted' | 'true-love'; defer: string }
  prism?: 'heart-glimmer' | 'heart-lit' | 'deed-glimmer' | 'deed-lit' | 'whole'
  world: string
  number: number
  danger: number
  cast: string[] | 'any'
  leads: number[]
  needs: string[]
  flags: string[]
  battles: number
}

export interface EditionScenario {
  map: BattleMap
  /** Board parameters. The mission still owns the objective kind and the enemy identity. */
  objective: Objective
  regulars: number
  formation?: Array<{ kind: 'chorus' | 'mute'; role: Role }>
  civilian?: { id: string; label: string }
  people?: string
}

export interface EditionCatalog {
  schemaVersion: 1
  partyRevision: number
  canonRevision: number
  parties: EditionParty[]
  pairs: EditionPair[]
  enemies: EditionEnemy[]
  finaleOpponent?: { slug: string; name: string }
  chapters: EditionChapterPlan[]
  placeholders: string[]
  scenarios: Record<string, EditionScenario>
  sorties?: Record<string, EditionSortie>
  bridgeByChapter?: Record<string, string>
  looks?: Record<string, Partial<Record<Look, EditionArtFile>>>
  presentation?: EditionPresentation
  relationships?: EditionRelationships
  social?: EditionSocial
}

export interface EditionContinuity {
  profile: { partyRevision: number; canonRevision: number }
  prior: { release: string; sha256: string }
}

export interface EditionRelease {
  schemaVersion: 1 | 2
  continuity?: EditionContinuity
  campaign: 'edition'
  release: string
  frame: boolean
  pages: { path: string; sha256: string; bytes: number }[]
  art?: EditionArtFile[]
}

export function editionArchive(release: string): string {
  const path = `edition/releases/${release}.json`
  if (!EDITION_ARCHIVE.test(path)) throw new Error('Invalid edition release')
  return path
}

export function editionArchiveRequest(release: string, digest: string): string {
  const path = editionArchive(release).replace(/\.json$/, `.${digest}.json`)
  if (!EDITION_ARCHIVE_REQUEST.test(path)) throw new Error('Invalid edition archive request')
  return path
}

export function parseEditionRelease(value: unknown): EditionRelease {
  const release = value as Partial<EditionRelease> | null
  if (!release || (release.schemaVersion !== 1 && release.schemaVersion !== 2) || release.campaign !== 'edition' ||
      typeof release.release !== 'string' || typeof release.frame !== 'boolean' ||
      !Array.isArray(release.pages) || !release.pages.length || release.pages.length > 80) throw new Error('Invalid edition manifest')
  editionArchive(release.release)
  const continuity = release.continuity
  if (release.schemaVersion === 1 || release.frame ? continuity !== undefined : !continuity) throw new Error('Invalid edition continuity')
  if (continuity) {
    const { profile, prior } = continuity
    if (release.frame || !profile || !prior || !Number.isSafeInteger(profile.partyRevision) || profile.partyRevision < 1 ||
        !Number.isSafeInteger(profile.canonRevision) || profile.canonRevision < 1 ||
        typeof prior.release !== 'string' || prior.release === release.release || !/^[a-f0-9]{64}$/.test(prior.sha256)) {
      throw new Error('Invalid edition continuity')
    }
    editionArchive(prior.release)
  }
  const paths = new Set<string>()
  for (const page of release.pages) {
    if (!page || typeof page.sha256 !== 'string' || !EDITION_PAYLOAD.test(page.path) ||
        page.path !== `edition/files/pack.${page.sha256}.json` || !Number.isSafeInteger(page.bytes) ||
        page.bytes < 1 || page.bytes > 8 * 1024 * 1024 || paths.has(page.path)) throw new Error('Invalid edition payload pin')
    paths.add(page.path)
  }
  if (release.art !== undefined) {
    if (!Array.isArray(release.art) || release.art.length > 5000) throw new Error('Invalid edition artwork index')
    for (const file of release.art) {
      if (!file || !/^[a-f0-9]{64}$/.test(file.sha256) || file.path !== `edition/art/${file.sha256}.png` ||
          !Number.isSafeInteger(file.bytes) || file.bytes < 33 || file.bytes > 24 * 1024 * 1024 || paths.has(file.path)) {
        throw new Error('Invalid edition artwork pin')
      }
      paths.add(file.path)
    }
  }
  return release as EditionRelease
}

export function isEditionChapter(id: string): boolean { return /^ne-[a-z0-9][a-z0-9-]{0,60}$/.test(id) }

export const EDITION_NIGHT_OUTCOMES = ['heart', 'friend', 'declined'] as const
export type EditionNightOutcome = typeof EDITION_NIGHT_OUTCOMES[number]

export function editionNightFlag(member: string, outcome: EditionNightOutcome) {
  return `ne-night-${member}-${outcome}`
}

export function editionNightOutcomes(seat?: Pick<EditionSeat, 'romance'>): readonly EditionNightOutcome[] {
  return editionAllowsCourtship(seat?.romance) ? EDITION_NIGHT_OUTCOMES : ['friend', 'declined']
}

export function editionPartyFlag(party: number) { return `ne-p${String(party).padStart(2, '0')}-aboard` }

export type EditionBoardingStatus = 'ashore' | 'partial' | 'aboard'

export function editionBoardingStatus(pair: EditionPair, completed: readonly string[], flags: readonly string[]): EditionBoardingStatus {
  const watched = completed.includes(pair.aboard)
  const recorded = pair.flags.filter(flag => flags.includes(flag)).length
  if (watched && recorded === pair.flags.length) return 'aboard'
  return watched || recorded > 0 ? 'partial' : 'ashore'
}

export function editionReady(plan: EditionChapterPlan, catalog: EditionCatalog, completed: readonly string[], flags: readonly string[]) {
  if (!plan.needs.every(id => completed.includes(id))) return false
  if (completed.includes(plan.id)) {
    const pair = plan.kind === 'aboard' ? catalog.pairs.find(row => row.aboard === plan.id) : undefined
    if (!pair || editionBoardingStatus(pair, completed, flags) !== 'partial') return false
  }
  if (plan.act !== 'II') return true
  const boarding = catalog.pairs.filter(pair => plan.party !== undefined
    ? pair.parties.includes(plan.party) : plan.needs.includes(pair.aboard))
  return boarding.every(pair => editionBoardingStatus(pair, completed, flags) === 'aboard')
}

export function editionChapterScenes(chapter: Chapter) {
  const last = chapter.scenes.at(-1)
  return last && chapter.debrief.steps.length ? [...chapter.scenes, {
    id: `${chapter.id}-debrief`, place: last.place, trigger: { talk: last.place }, cast: last.cast, steps: chapter.debrief.steps,
  }] : chapter.scenes
}

/** Resolve the authored seats before either bridge or ground deployment. */
export function editionFormation(catalog: EditionCatalog, plan: EditionChapterPlan, pairId?: string): EditionSeat[] {
  if (plan.act === 'I' && plan.party) return catalog.parties.find(party => party.number === plan.party)?.seats ?? []
  const cast = plan.cast === 'any' ? catalog.pairs.find(pair => pair.id === pairId)?.seats : plan.cast
  const lookup = new Map(catalog.parties.flatMap(party => party.seats.map(seat => [seat.id, seat] as const)))
  return (cast ?? []).flatMap(id => { const seat = lookup.get(id); return seat ? [seat] : [] })
}

export function editionBosses(mission: Mission) {
  return mission.enemies.flatMap(slot => slot.slot === 'boss' ? slot.pool : [])
}
