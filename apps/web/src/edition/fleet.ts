import { advanceEditionEngineering, advanceEditionWorkshop, commandTurn, editionBoardedPairCount, editionEligiblePairs, editionRoster, editionSortieResult,
  editionStores, editionProjectStatus, editionWatchForecast, freshEditionWorkshop, orderEditionPart, EDITION_STORES_MAX, EDITION_HULL_FLOOR, EDITION_RETURN_FUEL, EDITION_SHARED_CUTTER, snapshotEditionSortie,
  type CommandAction, type EditionRecipe, type EditionBridgeRun, type EditionCatalog, type EditionChapterPlan, type EditionCutter, type EditionSeat, type EditionSortie } from '@cyber/domain'
import type { EditionProgress } from './progress'
import { consumeEditionRest, editionBridgeReadiness, spendEditionMorale } from './relationships'
import { editionAwaySeats, editionRecalledSeat, editionUnderway, editionVoyageAway } from './expeditions'

export const EDITION_STATION_MOVE_FUEL = 1

export function editionTravelBlock(progress: EditionProgress, catalog: EditionCatalog, world: string) {
  const parties = catalog.parties.filter(row => row.world === world)
  if (!parties.length) return 'Destination unavailable.'
  if (world === (progress.anchor ?? catalog.parties[0]?.world)) return 'Homestretch is here.'
  if (editionUnderway(progress)) return 'Dock the travelling cutter before moving Homestretch.'
  if (Object.values(progress.runs).some(run => run.bridge?.input || run.battle?.started)) return 'Resume or finish the active operation.'
  const systems = new Set(parties.map(party => party.system))
  const local = catalog.pairs.filter(pair => systems.has(pair.system))
  if (!local.some(pair => progress.completed.includes(pair.aboard) && pair.flags.every(flag => progress.flags.includes(flag)))) {
    return 'Board a sister pair from this system to open the route.'
  }
  if (editionStores(progress.engineering).fuel < EDITION_STATION_MOVE_FUEL) return 'Load fuel at Homestretch.'
  return ''
}

export function moveEditionStation(progress: EditionProgress, catalog: EditionCatalog, world: string): EditionProgress {
  if (editionTravelBlock(progress, catalog, world)) return progress
  const stock = editionStores(progress.engineering)
  return advanceEditionStation({ ...progress, anchor: world, engineering: {
    ...progress.engineering, stores: { ...stock, fuel: stock.fuel - EDITION_STATION_MOVE_FUEL },
  } }, catalog)
}

export function editionCutter(progress: EditionProgress, id: string): EditionCutter | undefined {
  return progress.cutters?.[id] ?? (id === EDITION_SHARED_CUTTER ? { commissioned: 0, integrity: 12, fuel: 5, provisions: 6 } : undefined)
}

export function editionCrewAtStation(progress: EditionProgress, catalog: EditionCatalog) {
  const roster = editionRoster(catalog, progress.completed, progress.flags)
  const deployed = new Set([...editionAwaySeats(progress), ...Object.values(progress.runs).flatMap(run => [
    ...(run.bridge?.input?.presentation?.present ?? []).map(actor => String(actor.speaker)),
    ...(run.battle?.started ? run.battle.input.units.filter(unit => unit.side === 'squad').flatMap(unit => unit.ref?.id ?? []) : []),
  ])])
  return roster.filter(row => row.boarding === 'aboard' && !deployed.has(row.seat.id) && !deployed.has(String(row.seat.speaker)))
}

export function advanceEditionStation(progress: EditionProgress, catalog: EditionCatalog) {
  const count = editionBoardedPairCount(editionRoster(catalog, progress.completed, progress.flags))
  const present = editionCrewAtStation(progress, catalog).map(row => row.seat.id)
  const engineering = advanceEditionEngineering(progress.engineering, count, true, present)
  if (engineering === progress.engineering) return progress
  const { assigned } = editionWatchForecast(progress.engineering, count, present)
  const workshop = progress.workshop && advanceEditionWorkshop(progress.workshop, !!assigned.fabrication)
  const deployed = new Set(Object.values(progress.runs).flatMap(run => run.battle?.started
    ? run.battle.input.units.filter(unit => unit.side === 'squad').flatMap(unit => unit.ref?.id ?? []) : []))
  const recovery = progress.recovery && Object.fromEntries(Object.entries(progress.recovery).flatMap(([seat, remaining]) => {
    const left = remaining - (deployed.has(seat) ? 0 : assigned.infirmary && present.includes(seat) ? 2 : 1)
    return left > 0 ? [[seat, left]] : []
  }))
  return { ...progress, engineering, ...(workshop ? { workshop } : {}), ...(recovery ? { recovery } : {}) }
}

export function queueEditionPart(progress: EditionProgress, catalog: EditionCatalog, part: EditionRecipe) {
  const present = editionCrewAtStation(progress, catalog).map(row => row.seat.id)
  const staffed = !!editionWatchForecast(progress.engineering, 0, present).assigned.fabrication
  const old = progress.workshop ?? freshEditionWorkshop()
  const workshop = orderEditionPart(old, part, editionProjectStatus(progress.engineering, 'fabrication') === 'active', staffed)
  return workshop === old ? progress : { ...progress, workshop }
}

export function orderEditionCutter(progress: EditionProgress, catalog: EditionCatalog, pair: string): EditionProgress {
  if (!editionCommissionReady(progress, catalog, pair)) return progress
  const accelerated = editionProjectStatus(progress.engineering, 'shipyard') === 'active'
  const cutter = { commissioned: progress.engineering.absoluteWatch + (accelerated ? 1 : 2), integrity: 12, fuel: 3, provisions: 4 }
  return { ...progress, cutters: { ...progress.cutters, [pair]: cutter } }
}

export function editionCommissionReady(progress: EditionProgress, catalog: EditionCatalog, pair: string) {
  if (editionCutter(progress, pair) || !catalog.chapters.some(plan => plan.kind === 'reveal' && progress.completed.includes(plan.id))) return false
  const builds = Object.values(progress.cutters ?? {}).filter(cutter => cutter.commissioned > progress.engineering.absoluteWatch)
  if (builds.length >= 2) return false
  const reach = catalog.chapters.find(plan => plan.kind === 'reach' && plan.pair === pair)
  return !!reach && editionEligiblePairs(catalog, reach, progress.completed, progress.flags).some(entry => entry.id === pair)
}

export function editionBridgePairs(catalog: EditionCatalog, progress: EditionProgress, plan: EditionChapterPlan, sortie: string) {
  const eligible = editionEligiblePairs(catalog, plan, progress.completed, progress.flags)
  if (plan.kind !== 'reach') return eligible.filter(pair => !editionVoyageAway(progress, pair.id))
  if (plan.pair && progress.voyages?.[plan.pair]) return eligible
  const candidates = new Set(catalog.chapters.filter(chapter => catalog.bridgeByChapter?.[chapter.id] === sortie).map(chapter => chapter.pair))
  return editionEligiblePairs(catalog, { ...plan, pair: undefined }, progress.completed, progress.flags)
    .filter(pair => candidates.has(pair.id))
}

export function editionBridgeShortfall(progress: EditionProgress, id: string, sortie: EditionSortie, relief?: EditionBridgeRun['relief']) {
  const cutter = editionCutter(progress, id)
  if (!cutter || cutter.commissioned > progress.engineering.absoluteWatch) return null
  const reserved = relief?.vessel === id ? relief : undefined
  return {
    fuel: Math.max(0, sortie.encounter.cost.fuel + EDITION_RETURN_FUEL - cutter.fuel - (reserved?.fuel ?? 0)),
    provisions: Math.max(0, sortie.encounter.cost.provisions - cutter.provisions - (reserved?.provisions ?? 0)),
    repairs: Math.max(0, EDITION_HULL_FLOOR - cutter.integrity - (reserved?.repairs ?? 0)),
  }
}

/** Relief only prepares the active required departure. It is never applied to a paid attempt. */
export function provisionEditionBridge(progress: EditionProgress, chapter: string, vessel: string, sortie: EditionSortie): EditionProgress {
  const run = progress.runs[chapter]
  const bridge = run?.bridge
  const gap = editionBridgeShortfall(progress, vessel, sortie)
  if (!bridge || bridge.input || bridge.sortie !== sortie.encounter.id || !gap || !(gap.fuel || gap.provisions || gap.repairs)) return progress
  return { ...progress, runs: { ...progress.runs, [chapter]: { ...run, bridge: { ...bridge, relief: { vessel, ...gap } } } } }
}

export function transferEditionStores(progress: EditionProgress, id: string, kind: 'fuel' | 'provisions', direction: 1 | -1): EditionProgress {
  const cutter = editionCutter(progress, id)
  const stores = editionStores(progress.engineering)
  if (!cutter || cutter.commissioned > progress.engineering.absoluteWatch || editionVoyageAway(progress, id) ||
    Object.values(progress.runs).some(run => run.bridge?.input && run.bridge.vessel === id)) return progress
  const stationAmount = stores[kind] - direction
  const cutterAmount = cutter[kind] + direction
  if (stationAmount < 0 || stationAmount > EDITION_STORES_MAX || cutterAmount < 0 || cutterAmount > 12) return progress
  return { ...progress, engineering: { ...progress.engineering, stores: { ...stores, [kind]: stationAmount } },
    cutters: { ...progress.cutters, [id]: { ...cutter, [kind]: cutterAmount } } }
}

export function launchEditionBridge(progress: EditionProgress, chapter: string, vessel: string, seats: EditionSeat[], sortie: EditionSortie, useMorale = false): EditionProgress {
  const run = progress.runs[chapter]
  const bridge = run?.bridge
  const cutter = editionCutter(progress, vessel)
  const relief = bridge?.relief?.vessel === vessel ? bridge.relief : undefined
  const gap = editionBridgeShortfall(progress, vessel, sortie, relief)
  if (!run || !bridge || bridge.input || bridge.sortie !== sortie.encounter.id || !cutter || !gap || gap.fuel || gap.provisions || gap.repairs ||
      progress.clearedApproaches?.includes(sortie.encounter.id) || Object.values(progress.runs).some(open => open.bridge?.input)) return progress
  const voyage = progress.voyages?.[vessel]
  const expeditionSortie = sortie.scope === 'reach-shared' || sortie.scope === 'palinode-shared'
  if (editionUnderway(progress) || (voyage && voyage.phase !== 'home' &&
      (!expeditionSortie || voyage.phase !== 'berthed' || editionRecalledSeat(voyage, progress.engineering.absoluteWatch)))) return progress
  const required = editionBridgeShortfall(progress, vessel, sortie)!
  const integrity = cutter.integrity + (relief ? required.repairs : 0)
  const name = vessel === EDITION_SHARED_CUTTER ? 'Shared cutter' : 'Expedition cutter'
  const setup = snapshotEditionSortie(sortie, seats, bridge.crew, { id: vessel, integrity, name }, progress.bridgeDrills)
  if (!setup) return progress
  const readiness = editionBridgeReadiness(progress, seats, bridge.crew, useMorale)
  const buffs = readiness.morale ? [[readiness.morale.section, readiness.morale.shields]] :
    [readiness.bond, readiness.rest].flatMap(row => row ? [[row.section, 1]] : [])
  const input = buffs.length ? { ...setup, openingShields: Object.fromEntries(buffs) } : setup
  const launched = readiness.morale ? spendEditionMorale(progress, [[readiness.morale.seat, readiness.morale]]) :
    readiness.rest ? consumeEditionRest(progress, [readiness.rest.seat], 'bridge') : progress
  const next = { ...cutter, integrity, fuel: cutter.fuel + (relief ? required.fuel : 0) - sortie.encounter.cost.fuel,
    provisions: cutter.provisions + (relief ? required.provisions : 0) - sortie.encounter.cost.provisions }
  return { ...launched, cutters: { ...launched.cutters, [vessel]: next },
    runs: { ...launched.runs, [chapter]: { ...run, bridge: { ...bridge, vessel, input, readiness, relief: undefined, dialoguePhase: undefined, withdrawnCast: undefined } } } }
}

export function retryEditionBridge(run: EditionBridgeRun): EditionBridgeRun {
  return editionSortieResult(run)?.result === 'lost' ? { ...run, actions: [], dialoguePhase: 'retry' } : run
}

export function issueEditionOrder(run: EditionBridgeRun, turn: number, action: CommandAction) {
  const state = editionSortieResult(run)
  if (!run.input || !state || state.turn !== turn || commandTurn(run.input, state, action) === state) return run
  return { ...run, actions: [...run.actions, action], dialoguePhase: undefined }
}

export function settleEditionBridge(progress: EditionProgress, catalog: EditionCatalog, chapter: string): EditionProgress {
  const run = progress.runs[chapter]
  const bridge = run?.bridge
  const result = bridge && editionSortieResult(bridge)
  const cutter = bridge?.vessel ? editionCutter(progress, bridge.vessel) : undefined
  if (!run || !bridge?.vessel || !cutter || result?.result !== 'won' || progress.clearedApproaches?.includes(bridge.sortie)) return progress
  const next = advanceEditionStation(progress, catalog)
  const officers = new Set(Object.values(bridge.input?.presentation?.crew ?? {}).map(actor => String(actor.speaker)))
  const bridgeDrills = { ...progress.bridgeDrills }
  for (const seat of catalog.parties.flatMap(party => party.seats)) if (officers.has(String(seat.speaker))) {
    bridgeDrills[seat.id] = (bridgeDrills[seat.id] ?? 0) + 1
  }
  return { ...next, bridgeDrills, clearedApproaches: [...(progress.clearedApproaches ?? []), bridge.sortie],
    cutters: { ...progress.cutters, [bridge.vessel]: { ...cutter, integrity: result.hull } },
    runs: { ...progress.runs, [chapter]: { ...run, bridge: undefined } } }
}
