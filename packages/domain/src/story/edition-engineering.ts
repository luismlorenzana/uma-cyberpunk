import { buildStationRoom, firstStation, setStationPower, stationBuildBlocks, stationRoom, STATION_MODULES, tickStation,
  type StationState } from '../station'
import { EDITION_HABITATS, type EditionHabitat, type EditionResident } from './edition-housing'

const COMMISSIONING_ALLOY = 18
const ALLOY_PER_PAIR = 12

export const EDITION_SERVICE_ROOMS = ['reactor-bank', 'life-support', 'fabrication', 'infirmary', 'shipyard'] as const
export const EDITION_DUTIES = ['reactor', 'life-support', 'fabrication', 'infirmary', 'shipyard'] as const
const projects = [...EDITION_HABITATS, ...EDITION_SERVICE_ROOMS] as const
export type EditionServiceRoom = typeof EDITION_SERVICE_ROOMS[number]
export type EditionProject = typeof projects[number]
export type EditionDuty = typeof EDITION_DUTIES[number]

export interface EditionStores { fuel: number; provisions: number; salvage: number }
export const EDITION_STORES_MAX = 99
const initialStores: EditionStores = { fuel: 4, provisions: 6, salvage: 0 }

export interface EditionEngineering {
  absoluteWatch: number
  rooms: Partial<Record<EditionProject, number>>
  off?: EditionServiceRoom[]
  duties?: Partial<Record<EditionDuty, string>>
  autoStaff?: boolean
  stores?: EditionStores
  report?: { at: number; assigned: Partial<Record<EditionDuty, string>>; upkeep: number; shortfall: number }
}

export const editionStores = (engineering: EditionEngineering) => engineering.stores ?? initialStores

export function parseEditionEngineering(value: unknown, legacy: readonly EditionHabitat[] = []): EditionEngineering {
  const state = value && typeof value === 'object' ? value as Partial<EditionEngineering> : undefined
  const watch = state?.absoluteWatch ?? 0
  const rooms: EditionEngineering['rooms'] = {}
  for (const room of projects) {
    const left = state ? state.rooms?.[room] : legacy.some(habitat => habitat === room) ? 0 : undefined
    if (typeof left === 'number' && Number.isSafeInteger(left) && left >= 0 && left <= STATION_MODULES[room].watches) rooms[room] = left
  }
  const stock = state?.stores
  const stores = stock && Object.values(stock).every(value => Number.isSafeInteger(value) && value >= 0) ? {
    fuel: Math.min(stock.fuel, EDITION_STORES_MAX), provisions: Math.min(stock.provisions, EDITION_STORES_MAX), salvage: stock.salvage,
  } : undefined
  const duties = Object.fromEntries(EDITION_DUTIES.flatMap(room => {
    const actor = state?.duties?.[room]
    return typeof actor === 'string' && actor.length <= 100 ? [[room, actor]] : []
  }))
  const off = EDITION_SERVICE_ROOMS.filter(room => Array.isArray(state?.off) && state.off.includes(room) && rooms[room] === 0)
  return { absoluteWatch: Number.isSafeInteger(watch) && watch >= 0 && watch < Number.MAX_SAFE_INTEGER ? watch : 0, rooms,
    ...(stores ? { stores } : {}), ...(off.length ? { off } : {}), ...(Object.keys(duties).length ? { duties } : {}),
    ...(state?.autoStaff === false ? { autoStaff: false } : {}),
    ...(state?.report && Number.isSafeInteger(state.report.at) ? { report: state.report } : {}) }
}

export function editionBoardedPairCount(roster: readonly EditionResident[]) {
  return new Set(roster.flatMap(row => row.boarding === 'aboard' ? [row.party.pair] : [])).size
}

function stationOf(engineering: EditionEngineering): StationState {
  const { absoluteWatch, rooms, off } = engineering
  return { ...firstStation(), absoluteWatch, rooms, off: off ?? [] }
}

export function editionInstalledHabitats(engineering: EditionEngineering) {
  const station = stationOf(engineering)
  return EDITION_HABITATS.filter(room => stationRoom(station, room) === 'active')
}

export function editionEngineeringAlloy(engineering: EditionEngineering, boardedPairs: number) {
  const earned = boardedPairs > 0 ? COMMISSIONING_ALLOY + boardedPairs * ALLOY_PER_PAIR : 0
  const committed = projects.reduce((sum, room) => sum + (engineering.rooms[room] !== undefined ? STATION_MODULES[room].cost : 0), 0)
  return Math.max(0, earned + editionStores(engineering).salvage - committed)
}

function walletOf(engineering: EditionEngineering, boardedPairs: number) {
  return { credits: 0, data: 0, alloy: editionEngineeringAlloy(engineering, boardedPairs) }
}

export function editionHabitatBuild(engineering: EditionEngineering, boardedPairs: number, room: EditionHabitat) {
  const station = stationOf(engineering)
  const status = stationRoom(station, room)
  const definition = STATION_MODULES[room]
  return {
    status,
    remaining: engineering.rooms[room] ?? definition.watches,
    completesAt: engineering.absoluteWatch + (engineering.rooms[room] ?? definition.watches),
    capacity: STATION_MODULES.quarters.berths + EDITION_HABITATS.reduce((total, habitat) =>
      total + (habitat === room || stationRoom(station, habitat) !== 'empty' ? STATION_MODULES[habitat].berths : 0), 0),
    blocks: status === 'empty' ? boardedPairs === 0 ? ['Board the Homestretch with a sister pair.']
      : stationBuildBlocks(station, walletOf(engineering, boardedPairs), room) : [],
  }
}

export function startEditionHabitat(engineering: EditionEngineering, boardedPairs: number, room: EditionHabitat): EditionEngineering {
  return startEditionProject(engineering, boardedPairs, room)
}

export const editionProjectStatus = (engineering: EditionEngineering, room: EditionProject | EditionDuty) =>
  stationRoom(stationOf(engineering), room)

export function editionServiceBuild(engineering: EditionEngineering, boardedPairs: number, room: EditionServiceRoom) {
  const available = walletOf(engineering, boardedPairs)
  // Keep the two mandatory habitat budgets available when competing work is ordered.
  const reserved = EDITION_HABITATS.reduce((sum, habitat) => sum + (engineering.rooms[habitat] === undefined ? STATION_MODULES[habitat].cost : 0), 0)
  return boardedPairs ? stationBuildBlocks(stationOf(engineering), { ...available, alloy: Math.max(0, available.alloy - reserved) }, room)
    : ['Board the Homestretch with a sister pair.']
}

export function startEditionProject(engineering: EditionEngineering, boardedPairs: number, room: EditionProject): EditionEngineering {
  if (!boardedPairs || EDITION_SERVICE_ROOMS.some(service => service === room && editionServiceBuild(engineering, boardedPairs, service).length)) return engineering
  const result = buildStationRoom(stationOf(engineering), walletOf(engineering, boardedPairs), room)
  if (!result) return engineering
  return { ...engineering, rooms: result.station.rooms }
}

export function editionSetPower(engineering: EditionEngineering, room: EditionServiceRoom): EditionEngineering {
  const station = setStationPower(stationOf(engineering), room)
  const off = EDITION_SERVICE_ROOMS.filter(service => station.off.includes(service))
  return { ...engineering, off }
}

export function editionAssignDuty(engineering: EditionEngineering, room: EditionDuty, actor?: string): EditionEngineering {
  if (editionProjectStatus(engineering, room) !== 'active') return engineering
  const duties = Object.fromEntries(Object.entries(engineering.duties ?? {}).filter(([key, id]) => key !== room && id !== actor))
  if (actor) duties[room] = actor
  return { ...engineering, duties }
}

export function editionWatchForecast(engineering: EditionEngineering, boardedPairs: number, present: readonly string[]) {
  const assigned: NonNullable<EditionEngineering['duties']> = {}
  const active = EDITION_DUTIES.filter(room => editionProjectStatus(engineering, room) === 'active')
  for (const room of active) {
    const actor = engineering.duties?.[room]
    if (actor && present.includes(actor) && !Object.values(assigned).includes(actor)) assigned[room] = actor
  }
  const available = present.filter(actor => !Object.values(assigned).includes(actor))
  for (const room of active) {
    if (!assigned[room] && engineering.autoStaff !== false) {
      const actor = available.shift()
      if (actor) assigned[room] = actor
    }
  }
  const duty = engineering.absoluteWatch % 3 === 0
  const upkeep = boardedPairs && engineering.absoluteWatch % 3 === 2 ? Math.ceil(boardedPairs / 5) : 0
  return { assigned, upkeep, fuel: duty && assigned.reactor ? 1 : 0,
    provisions: duty && assigned['life-support'] ? 2 + Math.ceil(boardedPairs / 5) : 0,
    salvage: duty ? Number(!!assigned.fabrication) + Number(!!assigned.shipyard) : 0 }
}

export function advanceEditionEngineering(engineering: EditionEngineering, boardedPairs: number, allowIdle = false,
  present: readonly string[] = []): EditionEngineering {
  if (!boardedPairs || (!allowIdle && !projects.some(room => (engineering.rooms[room] ?? 0) > 0))) return engineering
  const { station } = tickStation(stationOf(engineering), new Set())
  const off = EDITION_SERVICE_ROOMS.filter(room => station.off.includes(room))
  const next = { ...engineering, absoluteWatch: station.absoluteWatch, rooms: station.rooms, ...(off.length ? { off } : {}) }
  if (!allowIdle) return next
  const saved = editionStores(engineering)
  const forecast = editionWatchForecast(engineering, boardedPairs, present)
  const rations = saved.provisions + forecast.provisions - forecast.upkeep
  return { ...next, stores: { fuel: Math.min(EDITION_STORES_MAX, saved.fuel + forecast.fuel),
    provisions: Math.max(0, Math.min(EDITION_STORES_MAX, rations)), salvage: saved.salvage + forecast.salvage },
    report: { at: station.absoluteWatch, assigned: forecast.assigned, upkeep: forecast.upkeep, shortfall: Math.max(0, -rations) } }
}
