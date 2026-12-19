import {
  addEditionMaterials, editionProjectStatus, editionStores, editionWatchForecast, EDITION_HULL_FLOOR, EDITION_STORES_MAX,
  freshEditionWorkshop, type EditionCatalog, type EditionCutter,
} from '@cyber/domain'
import { advanceEditionStation, editionCrewAtStation, editionCutter } from './fleet'
import { editionExpedition, editionVoyageAway } from './expeditions'
import { editionGroundDeployed, type EditionProgress } from './progress'

const commissions = [
  { task: 'Salvage relay fittings', fuel: 2, provisions: 0, materials: 2 },
  { task: 'Unload relief stores', fuel: 0, provisions: 4, materials: 1 },
  { task: 'Sort yard scrap', fuel: 0, provisions: 0, materials: 4 },
  { task: 'Recover transit canisters', fuel: 3, provisions: 0, materials: 1 },
  { task: 'Restock the frontier berth', fuel: 1, provisions: 2, materials: 2 },
] as const
const contractLimit = 2
const fullHull = 12

export function editionPortServices(progress: EditionProgress, catalog: EditionCatalog, world: string) {
  const capitals = catalog.chapters.filter(plan => plan.kind === 'capital-settle')
  const index = capitals.findIndex(plan => plan.world === world)
  const capital = capitals[index]
  const offer = commissions[index]
  if (!capital || !offer) return
  const used = progress.portWork?.[world] ?? 0
  const anchor = progress.anchor ?? catalog.parties[0]?.world
  const block = !progress.completed.includes(capital.id) ? 'Settle the capital to open its port services.'
    : anchor !== world ? 'Move Homestretch to this system to accept port work.'
      : used >= contractLimit ? 'Both local work orders are complete.' : ''
  return { offer, block, remaining: Math.max(0, contractLimit - used) }
}

export function completeEditionPortWork(progress: EditionProgress, catalog: EditionCatalog, world: string): EditionProgress {
  const service = editionPortServices(progress, catalog, world)
  if (!service || service.block) return progress
  const stock = editionStores(progress.engineering)
  const { fuel, provisions, materials } = service.offer
  const work = {
    ...progress,
    engineering: { ...progress.engineering, stores: { ...stock, fuel: Math.min(EDITION_STORES_MAX, stock.fuel + fuel),
      provisions: Math.min(EDITION_STORES_MAX, stock.provisions + provisions) } },
    workshop: addEditionMaterials(progress.workshop ?? freshEditionWorkshop(), materials),
    portWork: { ...progress.portWork, [world]: (progress.portWork?.[world] ?? 0) + 1 },
  }
  return advanceEditionStation(work, catalog)
}

export function editionBerthWork(progress: EditionProgress, catalog: EditionCatalog, vessel: string) {
  const route = editionExpedition(catalog, vessel)
  const voyage = progress.voyages?.[vessel]
  const cutter = progress.cutters?.[vessel]
  if (!route || voyage?.phase !== 'berthed' || !cutter) return
  const deep = route.outbound.watches > 1
  const block = progress.berthWork?.includes(vessel) ? 'This berth task is complete.'
    : Object.values(progress.runs).some(run => run.bridge?.input && run.bridge.vessel === vessel || editionGroundDeployed(run.battle) && run.pair === vessel) ? 'Finish the active operation first.'
      : cutter.provisions < 1 ? 'Need one unreserved provision.' : ''
  return { title: deep ? 'Recover a navigation beacon' : 'Survey the supply lane', materials: deep ? 3 : 2, block }
}

export function finishEditionBerthWork(progress: EditionProgress, catalog: EditionCatalog, vessel: string): EditionProgress {
  const job = editionBerthWork(progress, catalog, vessel)
  const cutter = progress.cutters?.[vessel]
  if (!job || job.block || !cutter) return progress
  return advanceEditionStation({ ...progress,
    cutters: { ...progress.cutters, [vessel]: { ...cutter, provisions: cutter.provisions - 1 } },
    berthWork: [...(progress.berthWork ?? []), vessel],
    workshop: addEditionMaterials(progress.workshop ?? freshEditionWorkshop(), job.materials),
  }, catalog)
}

export function editionRepairQuote(progress: EditionProgress, catalog: EditionCatalog, vessel: string) {
  const cutter = editionCutter(progress, vessel)
  if (!cutter || cutter.commissioned > progress.engineering.absoluteWatch || !catalog.pairs.some(pair => progress.completed.includes(pair.aboard))) return
  const voyage = progress.voyages?.[vessel]
  const away = editionVoyageAway(progress, vessel)
  const active = Object.values(progress.runs).some(run =>
    run.bridge?.input && run.bridge.vessel === vessel ||
    editionGroundDeployed(run.battle) && run.pair === vessel)
  const present = editionCrewAtStation(progress, catalog).map(row => row.seat.id)
  const yard = !away && editionProjectStatus(progress.engineering, 'shipyard') === 'active' &&
    !!editionWatchForecast(progress.engineering, 0, present).assigned.shipyard
  const supplies = away ? cutter.provisions : editionStores(progress.engineering).provisions
  const gains = Math.min(fullHull - cutter.integrity, yard ? 5 : 3)
  const block = cutter.integrity >= fullHull ? 'Hull is at full integrity.'
    : active ? 'Finish or withdraw from this active operation.'
      : away && voyage?.phase !== 'berthed' ? 'Dock at a berth before repairing.'
        : supplies < 1 ? 'Need one provision for a standard repair.' : ''
  const emergency = !active && voyage?.phase === 'berthed' && cutter.integrity < EDITION_HULL_FLOOR && !voyage.patched
  return { cutter, away, gains, block, emergency }
}

export function repairEditionCutter(progress: EditionProgress, catalog: EditionCatalog, vessel: string, support = false): EditionProgress {
  const quote = editionRepairQuote(progress, catalog, vessel)
  if (!quote || (support ? !quote.emergency : !!quote.block)) return progress
  const { cutter, away, gains } = quote
  const voyage = progress.voyages?.[vessel]
  const stock = editionStores(progress.engineering)
  const repaired: EditionCutter = {
    ...cutter, integrity: support ? EDITION_HULL_FLOOR : cutter.integrity + gains,
    provisions: away && !support ? cutter.provisions - 1 : cutter.provisions,
  }
  const engineering = !away && !support ? { ...progress.engineering, stores: { ...stock, provisions: stock.provisions - 1 } } : progress.engineering
  const voyages = support && voyage ? { ...progress.voyages, [vessel]: { ...voyage, patched: true } } : progress.voyages
  return advanceEditionStation({ ...progress, engineering, voyages, cutters: { ...progress.cutters, [vessel]: repaired } }, catalog)
}
