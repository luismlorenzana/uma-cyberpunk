import { CAPITAL_SQUAD_SIZE, EXPEDITION_SQUAD_SIZE } from '@cyber/battle'
import { COMMAND_ORDERS, COMMAND_STATIONS, replayCommand, type CommandAction, type CommandEncounter, type CommandInput, type CommandStation } from '../ship/command'
import { parseCommandEncounter } from '../ship/command-parse'
import { P } from './parse'
import type { EditionBridgeReadiness } from './edition-relationships'
import type { Speaker } from './types'
import { editionBoardingStatus, editionFormation, editionRosterShape, type EditionCatalog, type EditionChapterPlan, type EditionSeat } from './edition'

export const EDITION_BRIDGE_STORY_PHASES = ['start', 'emitter-disabled', 'won', 'lost', 'retry', 'withdraw'] as const
export type EditionBridgeStoryPhase = typeof EDITION_BRIDGE_STORY_PHASES[number]
export interface EditionBridgeStoryLine {
  speaker?: Speaker
  station?: CommandStation
  text: string
  fallback: string
}
export interface EditionBridgeStoryCue { id: string; lines: EditionBridgeStoryLine[] }

export interface EditionSortie {
  title: string
  protectedObjective: string
  encounter: CommandEncounter
  placement: 'deployment' | 'completion' | 'entry'
  scope: 'system' | 'global' | 'reach-shared' | 'palinode-shared' | 'finale-chapter'
  watches: number
  dialogue?: Partial<Record<EditionBridgeStoryPhase, EditionBridgeStoryCue>>
}

interface SortieSpec {
  id: string
  title: string
  protectedObjective: string
  rules: 'hold' | 'disable-guns' | 'disable-fighters'
  cost: { fuel: number; provisions: number; watches: number }
  start: { transport: number; enemy: number; emitter?: number }
  threats: unknown
  binding: {
    before: 'ground-deploy' | 'chapter-completion' | 'chapter-entry'
    selector: { kind: EditionChapterPlan['kind']; system?: string; pairWaves?: number[] }
    scope: EditionSortie['scope']
  }
}

const placements = { 'ground-deploy': 'deployment', 'chapter-completion': 'completion', 'chapter-entry': 'entry' } as const
const calls = { evade: 'Change course', brace: 'Brace shields', fire: 'Fire', intercept: 'Intercept the incoming flight', strike: 'Launch the strike', reroute: 'Reroute power' } satisfies Record<typeof COMMAND_ORDERS[number], string>

export function bindEditionSorties(catalog: EditionCatalog, source: unknown) {
  const register = source as { schemaVersion?: number; sorties?: SortieSpec[] }
  if (register?.schemaVersion !== 1 || register.sorties?.length !== 14) throw new Error('Edition requires the fourteen registered sorties')
  const shape = editionRosterShape(catalog.parties.length)
  if (!shape) throw new Error('Edition sorties require a registered roster layout')
  const sorties: Record<string, EditionSortie> = {}
  const bridgeByChapter: Record<string, string> = {}
  for (const row of register.sorties) {
    const { scope, selector, before } = row.binding
    const placement = placements[before]
    if (!placement || sorties[row.id] || !row.title || !row.protectedObjective || row.cost.watches !== 1) throw new Error('Invalid or duplicate edition sortie')
    const { transport, enemy, emitter } = row.start
    const { fuel, provisions, watches } = row.cost
    if (row.rules === 'hold' ? emitter !== undefined : !emitter || !['disable-guns', 'disable-fighters'].includes(row.rules)) {
      throw new Error(`${row.id}: invalid bridge objective`)
    }
    const encounter = parseCommandEncounter(new P('edition sortie'), {
      id: row.id, calls, cost: { fuel, provisions }, transport, enemy, threats: row.threats,
      ...(emitter ? { assault: { emitter, emitterRequired: true, disabledFlag: row.id + '-disabled',
        call: 'Target the emitter', ...(row.rules === 'disable-fighters' ? { fighterTarget: true } : {}) } } : {}),
    }, row.id)
    const matches = catalog.chapters.filter(plan => {
      if (plan.kind !== selector.kind) return false
      const pair = catalog.pairs.find(entry => entry.id === plan.pair)
      const party = pair && catalog.parties.find(entry => entry.number === pair.parties[0])
      const system = pair?.system ?? catalog.parties.find(entry => entry.world === plan.world)?.system
      return (!selector.system || selector.system === system) && (!selector.pairWaves || !!party && selector.pairWaves.includes(party.wave))
    })
    const count = scope === 'reach-shared' ? 3 : scope === 'palinode-shared' ? (shape.waves - 3) * shape.systems : 1
    if (matches.length !== count || matches.some(plan => bridgeByChapter[plan.id])) throw new Error(`${row.id}: bridge placement does not match its registered consumers`)
    for (const plan of matches) bridgeByChapter[plan.id] = row.id
    sorties[row.id] = { encounter, title: row.title, protectedObjective: row.protectedObjective, placement, scope, watches }
  }
  if (Object.keys(bridgeByChapter).length !== shape.systems + 1 + shape.pairs + 2) throw new Error('Edition bridge consumers do not cover the campaign routes')
  return { sorties, bridgeByChapter }
}

export const EDITION_SHARED_CUTTER = 'shared'
export const EDITION_RETURN_FUEL = 1
export const EDITION_HULL_FLOOR = 8

export interface EditionCutter {
  integrity: number
  fuel: number
  provisions: number
  commissioned: number
}

export interface EditionBridgeRun {
  sortie: string
  placement: EditionSortie['placement']
  mission?: string
  pair?: string
  vessel?: string
  crew?: Partial<Record<CommandStation, string>>
  relief?: { vessel: string; fuel: number; provisions: number; repairs: number }
  dialogue?: Record<string, number>
  dialoguePhase?: 'retry' | 'withdraw'
  withdrawnCast?: CommandInput['presentation']
  input?: CommandInput
  readiness?: EditionBridgeReadiness
  actions: CommandAction[]
}

export function editionEligiblePairs(catalog: EditionCatalog, plan: EditionChapterPlan, completed: readonly string[], flags: readonly string[]) {
  return catalog.pairs.filter(pair => {
    if (plan.pair && pair.id !== plan.pair) return false
    if (editionBoardingStatus(pair, completed, flags) !== 'aboard') return false
    return pair.parties.every(number => catalog.chapters.some(chapter => chapter.kind === 'ship' && chapter.party === number && completed.includes(chapter.id)))
  }).sort((a, b) => completed.indexOf(a.aboard) - completed.indexOf(b.aboard))
}

const stations: Record<CommandStation, { job: EditionSeat['job']; offset: number }> = {
  pilot: { job: 'navigator', offset: 0 }, shields: { job: 'mechanic', offset: 0 },
  gunnery: { job: 'navigator', offset: 5 }, engineering: { job: 'engineer', offset: 5 },
}

export function editionBridgeCrew(seats: readonly EditionSeat[], requested: EditionBridgeRun['crew'] = {}) {
  const taken = new Set<string>()
  const assigned: Partial<Record<CommandStation, EditionSeat>> = {}
  for (const station of COMMAND_STATIONS) {
    const preferred = requested[station]
    const seat = seats.find(entry => entry.id === preferred && !taken.has(entry.id))
    if (seat) { assigned[station] = seat; taken.add(seat.id) }
  }
  for (const station of COMMAND_STATIONS) {
    if (assigned[station]) continue
    const { job, offset } = stations[station]
    const order = [...seats.slice(offset), ...seats.slice(0, offset)]
    const seat = order.find(entry => entry.job === job && !taken.has(entry.id)) ?? order.find(entry => !taken.has(entry.id))
    if (seat) { assigned[station] = seat; taken.add(seat.id) }
  }
  return assigned
}

export function editionBridgeManifest(catalog: EditionCatalog, plan: EditionChapterPlan, pair?: string) {
  return plan.kind === 'crossing' || plan.kind === 'reach'
    ? editionFormation(catalog, { ...plan, cast: 'any' }, pair) : editionFormation(catalog, plan, pair)
}

export const editionBridgeHasFormation = (sortie: EditionSortie, seats: number) =>
  seats === EXPEDITION_SQUAD_SIZE || (sortie.scope === 'system' && seats === CAPITAL_SQUAD_SIZE)

export function snapshotEditionSortie(sortie: EditionSortie, seats: EditionSeat[], assignments: EditionBridgeRun['crew'],
  vessel: { id: string; name: string; integrity: number }, drills: Readonly<Record<string, number>> = {}): CommandInput | undefined {
  const crew = editionBridgeCrew(seats, assignments)
  if (!editionBridgeHasFormation(sortie, seats.length) || Object.keys(crew).length !== 4 || vessel.integrity < EDITION_HULL_FLOOR) return
  const officers = Object.fromEntries(COMMAND_STATIONS.map(station => {
    const seat = crew[station]!
    return [station, Number(seat.job === stations[station].job) + Number((drills[seat.id] ?? 0) >= 2)]
  })) as CommandInput['officers']
  const actor = (seat: EditionSeat) => ({ speaker: seat.speaker, name: seat.name })
  const presentation = { crew: Object.fromEntries(Object.entries(crew).map(([station, seat]) => [station, actor(seat)])),
    present: seats.map(actor), objective: sortie.protectedObjective }
  const encounter = sortie.encounter
  const setup = { officers, vessel, presentation, reactor: 3, transport: encounter.transport, enemy: encounter.enemy, threats: encounter.threats }
  const assault = encounter.assault
  if (!assault) return { ...setup, version: 1 }
  const target = { emitter: assault.emitter, disabledFlag: assault.disabledFlag, emitterRequired: true as const }
  return assault.fighterTarget ? { ...setup, version: 3, assault: target, contributions: [] } : { ...setup, version: 2, assault: target }
}

export function editionSortieResult(run: EditionBridgeRun) {
  return run.input ? replayCommand(run.input, run.actions) : undefined
}
