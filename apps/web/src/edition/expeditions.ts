import {
  editionEligiblePairs, editionReady, EDITION_HULL_FLOOR, type EditionCatalog, type EditionChapterPlan, type EditionCutter,
} from '@cyber/domain'
import type { EditionProgress } from './progress'

type PassageCost = { fuel: number; provisions: number; watches: number }
export type PassageRelief = { fuel: number; provisions: number; repairs: number }
type VoyagePhase = 'outbound' | 'berthed' | 'inbound' | 'home'
export interface EditionVoyage {
  phase: VoyagePhase
  origin: string
  world: string
  home: string
  manifest: string[]
  arrival: number
  outbound: PassageCost
  reservedReturn: PassageCost
  shuttle?: { seat: string; direction: 'home' | 'berth'; at: number }
  patched?: boolean
}

const count = (value: unknown, limit: number) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= limit
const area = (value: unknown): value is string => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(value)
const validCost = (value: PassageCost | undefined) => !!value && count(value.fuel, 12) && count(value.provisions, 12) &&
  count(value.watches, 6) && value.watches >= 1

export function parseEditionVoyages(raw: unknown): Record<string, EditionVoyage> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  return Object.fromEntries(Object.entries(raw).flatMap(([id, field]) => {
    const value = field as Partial<EditionVoyage> | undefined
    if (!area(id) || !value || !['outbound', 'berthed', 'inbound', 'home'].includes(value.phase ?? '') ||
        !area(value.origin) || !area(value.world) || !area(value.home) || !count(value.arrival, Number.MAX_SAFE_INTEGER) ||
        !Array.isArray(value.manifest) || value.manifest.length !== 10 || !value.manifest.every(area) ||
        new Set(value.manifest).size !== 10 || !validCost(value.outbound) || !validCost(value.reservedReturn)) return []
    const shuttle = value.shuttle
    if (shuttle && (!value.manifest.includes(shuttle.seat) || !['home', 'berth'].includes(shuttle.direction) ||
      !count(shuttle.at, Number.MAX_SAFE_INTEGER))) return []
    return [[id, value as EditionVoyage]]
  }))
}

export function parseEditionPassageRelief(raw: unknown): Record<string, PassageRelief> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  return Object.fromEntries(Object.entries(raw).flatMap(([id, field]) => {
    const relief = field as Partial<PassageRelief> | undefined
    return area(id) && relief && count(relief.fuel, 3) && count(relief.provisions, 2) && count(relief.repairs, EDITION_HULL_FLOOR)
      ? [[id, relief as PassageRelief]] : []
  }))
}

export function editionExpedition(catalog: EditionCatalog, pair: string) {
  const roster = catalog.pairs.find(row => row.id === pair)
  const reach = catalog.chapters.find(row => row.kind === 'reach' && row.pair === pair)
  const end = catalog.chapters.find(row => row.kind === 'end' && row.pair === pair)
  const homecoming = catalog.chapters.find(row => row.kind === 'homecoming' && row.pair === pair)
  if (!roster || !reach || !end || !homecoming) return
  const approach = catalog.bridgeByChapter?.[reach.id]
  const deepLane = approach && catalog.sorties?.[approach]?.scope === 'palinode-shared'
  const outbound = { fuel: deepLane ? 2 : 1, provisions: 1, watches: deepLane ? 2 : 1 }
  const inbound = { fuel: 1, provisions: 1, watches: deepLane ? 2 : 1 }
  return { roster, reach, end, homecoming, outbound, inbound }
}

export function editionUnderway(progress: EditionProgress) {
  return Object.values(progress.voyages ?? {}).some(row => row.phase === 'outbound' || row.phase === 'inbound')
}

export function editionVoyageAway(progress: EditionProgress, pair: string) {
  const voyage = progress.voyages?.[pair]
  return !!voyage && voyage.phase !== 'home'
}

function activeDeployment(progress: EditionProgress) {
  return Object.values(progress.runs).some(run => !!run.bridge?.input || !!run.battle?.started)
}

export function editionRecalledSeat(voyage: EditionVoyage, watch: number) {
  const shuttle = voyage.shuttle
  if (!shuttle || voyage.phase === 'home') return
  if (shuttle.direction === 'home' || shuttle.at > watch) return shuttle.seat
}

export function editionAwaySeats(progress: EditionProgress) {
  const watch = progress.engineering.absoluteWatch
  return new Set(Object.values(progress.voyages ?? {}).flatMap(voyage => {
    if (voyage.phase === 'home') return []
    const shuttle = voyage.shuttle
    const ashore = shuttle?.direction === 'home' && shuttle.at <= watch ? shuttle.seat : undefined
    return voyage.manifest.filter(seat => seat !== ashore)
  }))
}

export function editionVoyageQuote(progress: EditionProgress, catalog: EditionCatalog, pair: string) {
  const route = editionExpedition(catalog, pair)
  const cutter = progress.cutters?.[pair]
  if (!route || !cutter || cutter.commissioned > progress.engineering.absoluteWatch) return
  return {
    route, cutter,
    gap: {
      fuel: Math.max(0, route.outbound.fuel + route.inbound.fuel - cutter.fuel),
      provisions: Math.max(0, route.outbound.provisions + route.inbound.provisions - cutter.provisions),
      repairs: Math.max(0, EDITION_HULL_FLOOR - cutter.integrity),
    },
  }
}

export function editionVoyageBlock(progress: EditionProgress, catalog: EditionCatalog, pair: string) {
  const route = editionExpedition(catalog, pair)
  if (!route) return 'This expedition is unavailable.'
  if (editionVoyageAway(progress, pair)) return 'This cutter is already deployed.'
  if (progress.completed.includes(route.end.id)) return 'This expedition has finished its operations.'
  const next = progress.completed.includes(route.reach.id) ? route.end : route.reach
  if (!editionReady(next, catalog, progress.completed, progress.flags) ||
      !editionEligiblePairs(catalog, route.reach, progress.completed, progress.flags).some(row => row.id === pair)) {
    return 'Secure the Gate and finish both parties’ first days aboard.'
  }
  if (editionUnderway(progress) || activeDeployment(progress)) return 'Dock the travelling cutter or finish the active operation.'
  if (!editionVoyageQuote(progress, catalog, pair)) return 'Commission this cutter first.'
  return ''
}

export function editionVoyageShortfall(progress: EditionProgress, pair: string, gap: PassageRelief) {
  const relief = progress.passageRelief?.[pair]
  return !!(gap.fuel > (relief?.fuel ?? 0) || gap.provisions > (relief?.provisions ?? 0) || gap.repairs > (relief?.repairs ?? 0))
}

export function requestEditionPassageRelief(progress: EditionProgress, catalog: EditionCatalog, pair: string): EditionProgress {
  if (editionVoyageBlock(progress, catalog, pair)) return progress
  const gap = editionVoyageQuote(progress, catalog, pair)!.gap
  if (!editionVoyageShortfall(progress, pair, gap)) return progress
  return { ...progress, passageRelief: { ...progress.passageRelief, [pair]: gap } }
}

export function departEditionVoyage(progress: EditionProgress, catalog: EditionCatalog, pair: string): EditionProgress {
  if (editionVoyageBlock(progress, catalog, pair)) return progress
  const { route, cutter, gap } = editionVoyageQuote(progress, catalog, pair)!
  if (editionVoyageShortfall(progress, pair, gap)) return progress
  const { outbound, inbound, roster, homecoming } = route
  const voyage: EditionVoyage = {
    phase: 'outbound', manifest: [...roster.seats], origin: progress.anchor ?? catalog.parties[0]!.world,
    world: route.reach.world, home: homecoming.world,
    arrival: progress.engineering.absoluteWatch + outbound.watches, outbound, reservedReturn: inbound,
  }
  const next: EditionCutter = { ...cutter, integrity: cutter.integrity + gap.repairs,
    fuel: cutter.fuel + gap.fuel - outbound.fuel - inbound.fuel,
    provisions: cutter.provisions + gap.provisions - outbound.provisions - inbound.provisions }
  const passageRelief = { ...progress.passageRelief }
  delete passageRelief[pair]
  return { ...progress, cutters: { ...progress.cutters, [pair]: next },
    voyages: { ...progress.voyages, [pair]: voyage }, passageRelief }
}

export function returnEditionVoyage(progress: EditionProgress, pair: string): EditionProgress {
  const voyage = progress.voyages?.[pair]
  const cutter = progress.cutters?.[pair]
  if (!voyage || voyage.phase !== 'berthed' || !cutter || editionUnderway(progress) || activeDeployment(progress)) return progress
  const watches = voyage.reservedReturn.watches + (cutter.integrity < EDITION_HULL_FLOOR ? 1 : 0)
  const next: EditionVoyage = { ...voyage, phase: 'inbound', arrival: progress.engineering.absoluteWatch + watches, shuttle: undefined }
  return { ...progress, voyages: { ...progress.voyages, [pair]: next } }
}

export function dockEditionVoyage(progress: EditionProgress, pair: string): EditionProgress {
  const voyage = progress.voyages?.[pair]
  if (!voyage || voyage.arrival > progress.engineering.absoluteWatch || !['outbound', 'inbound'].includes(voyage.phase)) return progress
  const phase = voyage.phase === 'outbound' ? 'berthed' : 'home'
  return { ...progress, voyages: { ...progress.voyages, [pair]: { ...voyage, phase } } }
}

export function shuttleEditionCrew(progress: EditionProgress, pair: string, seat: string): EditionProgress {
  const voyage = progress.voyages?.[pair]
  const watch = progress.engineering.absoluteWatch
  if (!voyage || voyage.phase !== 'berthed' || !voyage.manifest.includes(seat) ||
      activeDeployment(progress) || (voyage.shuttle && voyage.shuttle.at > watch)) return progress
  const recalled = editionRecalledSeat(voyage, watch)
  if (recalled && recalled !== seat) return progress
  const direction = recalled ? 'berth' : 'home'
  return { ...progress, voyages: { ...progress.voyages, [pair]: { ...voyage, shuttle: { seat, direction, at: watch + 1 } } } }
}

export function editionPassageChapterBlock(progress: EditionProgress, catalog: EditionCatalog, plan: EditionChapterPlan) {
  if (!plan.pair || !['reach', 'end', 'homecoming'].includes(plan.kind)) return ''
  const route = editionExpedition(catalog, plan.pair)
  if (!route) return ''
  const voyage = progress.voyages?.[plan.pair]
  if (!voyage) {
    // A chapter from before the navigation update can still be resumed from its original release.
    if (progress.runs[plan.id] || (plan.kind !== 'reach' &&
      progress.completed.includes(route.reach.id))) return ''
    return 'Prepare this expedition’s cutter itinerary.'
  }
  if (plan.kind === 'homecoming') return voyage.phase === 'home' ? '' : 'Return the cutter to its home port first.'
  if (voyage.phase !== 'berthed') return 'Dock the cutter at its expedition berth.'
  if (editionRecalledSeat(voyage, progress.engineering.absoluteWatch)) return 'Bring the recalled crew member back to the berth first.'
  return ''
}
