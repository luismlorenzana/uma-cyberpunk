import { STATION_MODULES, TEMPORARY_BERTHS } from '../station'
import { editionBoardingStatus, type EditionBoardingStatus, type EditionCatalog, type EditionParty, type EditionSeat } from './edition'

export const EDITION_HABITATS = ['habitat-a', 'habitat-b'] as const
export type EditionHabitat = typeof EDITION_HABITATS[number]
type HousingModule = 'quarters' | EditionHabitat | 'reserve'

export interface EditionHousing {
  installed: EditionHabitat[]
  assignments: Record<string, string>
}

export interface EditionRoom {
  id: string
  module: HousingModule
  label: string
}

export interface EditionResident {
  seat: EditionSeat
  party: EditionParty
  boarding: EditionBoardingStatus
  /** Position of the boarding completion in the edition save. */
  arrival?: number
}

export function editionRoster(catalog: EditionCatalog, completed: readonly string[], flags: readonly string[]): EditionResident[] {
  const order = new Map<string, number>()
  completed.forEach((id, index) => { if (!order.has(id)) order.set(id, index) })
  const parties = new Map(catalog.parties.map(party => [party.number, party]))
  const pairs = new Map(catalog.pairs.map(pair => {
    const members = pair.parties.flatMap(number => {
      const party = parties.get(number)
      return party?.pair === pair.id && party.system === pair.system ? party.seats.map(seat => seat.id) : []
    })
    const valid = members.length === 10 && new Set(members).size === 10 && pair.seats.length === 10 &&
      new Set(pair.seats).size === 10 && members.every(seat => pair.seats.includes(seat))
    return [pair.id, { pair, status: valid ? editionBoardingStatus(pair, completed, flags) : 'ashore' as const, arrival: order.get(pair.aboard) }]
  }))
  return catalog.parties.flatMap(party => {
    const entry = pairs.get(party.pair)
    const member = entry?.pair.parties.includes(party.number)
    return party.seats.map(seat => {
      const boarding = member && entry?.pair.seats.includes(seat.id) ? entry.status : 'ashore'
      return { seat, party, boarding, arrival: boarding === 'aboard' ? entry?.arrival : undefined }
    })
  })
}

export function parseEditionHousing(value: unknown): EditionHousing {
  const source = value && typeof value === 'object' ? value as Partial<EditionHousing> : {}
  const installed = Array.isArray(source.installed) ? source.installed : []
  const reservations = source.assignments && typeof source.assignments === 'object' && !Array.isArray(source.assignments)
    ? Object.entries(source.assignments).filter(([, room]) => typeof room === 'string') : []
  return { installed: EDITION_HABITATS.filter(habitat => installed.includes(habitat)), assignments: Object.fromEntries(reservations) }
}

/** Installed housing is the edition station input. Core Quarters is always present. */
export function editionRooms(housing: EditionHousing): EditionRoom[] {
  const modules: HousingModule[] = ['quarters', ...EDITION_HABITATS.filter(habitat => housing.installed.includes(habitat)), 'reserve']
  return modules.flatMap(module => {
    const definition = module === 'reserve' ? { berths: TEMPORARY_BERTHS, label: 'Reserve' } : STATION_MODULES[module]
    return Array.from({ length: definition.berths }, (_, i) => ({
      id: `${module}:${i + 1}`, module, label: `${definition.label} ${module === 'reserve' ? 'berth' : 'cabin'} ${i + 1}`,
    }))
  })
}

function inArrivalOrder(a: EditionResident, b: EditionResident) {
  return a.arrival! - b.arrival! || (a.seat.id < b.seat.id ? -1 : a.seat.id > b.seat.id ? 1 : 0)
}

/** Preserve valid reservations, promote reserve residents first, and allocate arrivals in boarding order. */
export function reconcileEditionHousing(housing: EditionHousing, roster: readonly EditionResident[]): EditionHousing {
  const residents = roster.filter(row => row.boarding === 'aboard').sort(inArrivalOrder)
  const rooms = editionRooms(housing)
  const valid = new Map(rooms.map(room => [room.id, room]))
  const taken = new Set<string>()
  const assignments: Record<string, string> = Object.create(null)
  for (const { seat } of residents) {
    const reservation = housing.assignments[seat.id]
    if (reservation && valid.has(reservation) && !taken.has(reservation)) {
      assignments[seat.id] = reservation
      taken.add(reservation)
    }
  }

  const reserved = residents.filter(({ seat }) => valid.get(assignments[seat.id] ?? '')?.module === 'reserve')
  const waiting = residents.filter(({ seat }) => !assignments[seat.id])
  const privateVacancies = rooms.filter(room => room.module !== 'reserve' && !taken.has(room.id))
  const privateQueue = [...reserved, ...waiting]
  privateVacancies.forEach((room, i) => {
    const row = privateQueue[i]
    if (!row) return
    const previous = assignments[row.seat.id]
    if (previous) taken.delete(previous)
    assignments[row.seat.id] = room.id
  })
  const reserveVacancies = rooms.filter(room => room.module === 'reserve' && !taken.has(room.id))
  waiting.filter(({ seat }) => !assignments[seat.id]).forEach(({ seat }, i) => {
    const room = reserveVacancies[i]
    if (room) assignments[seat.id] = room.id
  })

  const assigned = Object.entries(assignments)
  return assigned.length === Object.keys(housing.assignments).length &&
    assigned.every(([seat, room]) => housing.assignments[seat] === room) ? housing : { ...housing, assignments }
}

export function moveEditionCabin(housing: EditionHousing, roster: readonly EditionResident[], seat: string, roomId: string): EditionHousing {
  if (!roster.some(row => row.seat.id === seat && row.boarding === 'aboard')) return housing
  if (!editionRooms(housing).some(room => room.id === roomId && room.module !== 'reserve')) return housing
  if (Object.values(housing.assignments).includes(roomId)) return housing
  return { ...housing, assignments: { ...housing.assignments, [seat]: roomId } }
}
