import { buildStationRoom, firstStation, stationBuildBlocks, stationRoom, STATION_MODULES, tickStation, type StationState } from '../station'
import { EDITION_HABITATS, type EditionHabitat, type EditionResident } from './edition-housing'

const COMMISSIONING_ALLOY = 18
const ALLOY_PER_PAIR = 12

export interface EditionEngineering {
  absoluteWatch: number
  rooms: Partial<Record<EditionHabitat, number>>
}

export function parseEditionEngineering(value: unknown, legacy: readonly EditionHabitat[] = []): EditionEngineering {
  const state = value && typeof value === 'object' ? value as Partial<EditionEngineering> : undefined
  const watch = state?.absoluteWatch ?? 0
  const rooms: EditionEngineering['rooms'] = {}
  for (const room of EDITION_HABITATS) {
    const left = state ? state.rooms?.[room] : legacy.includes(room) ? 0 : undefined
    if (typeof left === 'number' && Number.isSafeInteger(left) && left >= 0 && left <= STATION_MODULES[room].watches) rooms[room] = left
  }
  return { absoluteWatch: Number.isSafeInteger(watch) && watch >= 0 && watch < Number.MAX_SAFE_INTEGER ? watch : 0, rooms }
}

export function editionBoardedPairCount(roster: readonly EditionResident[]) {
  return new Set(roster.flatMap(row => row.boarding === 'aboard' ? [row.party.pair] : [])).size
}

function stationOf(engineering: EditionEngineering): StationState {
  return { ...firstStation(), ...engineering }
}

export function editionInstalledHabitats(engineering: EditionEngineering) {
  const station = stationOf(engineering)
  return EDITION_HABITATS.filter(room => stationRoom(station, room) === 'active')
}

export function editionEngineeringAlloy(engineering: EditionEngineering, boardedPairs: number) {
  const earned = boardedPairs > 0 ? COMMISSIONING_ALLOY + boardedPairs * ALLOY_PER_PAIR : 0
  const committed = EDITION_HABITATS.reduce((sum, room) => sum + (engineering.rooms[room] !== undefined ? STATION_MODULES[room].cost : 0), 0)
  return Math.max(0, earned - committed)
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
  if (!boardedPairs) return engineering
  const result = buildStationRoom(stationOf(engineering), walletOf(engineering, boardedPairs), room)
  if (!result) return engineering
  return { ...engineering, rooms: result.station.rooms }
}

export function advanceEditionEngineering(engineering: EditionEngineering, boardedPairs: number): EditionEngineering {
  if (!boardedPairs || !EDITION_HABITATS.some(room => (engineering.rooms[room] ?? 0) > 0)) return engineering
  const { station } = tickStation(stationOf(engineering), new Set())
  return { absoluteWatch: station.absoluteWatch, rooms: station.rooms }
}
