import type { PlaceDesign, PlaceDoor, DrawnPiece } from '@luismlorenzana/uma-stage/place'
import type { DayPerson } from '@luismlorenzana/uma-life/react'
import { openRooms, roomFor, ROOMS, type RoomId } from './rooms'
import type { Room } from '@cyber/rules/battle'

/** What each place on the deck is called: the rooms' own (`rooms.ts`), the two passages, and the shore's. */
export const titles: Record<string, string> = {
  ...Object.fromEntries(ROOMS.map((r) => [r.id, r.title])), passage: 'Passage', lower: 'Lower deck',
  port: 'Quay', market: 'Market', bar: 'Café', park: 'Terrace',
}

const furniture: Record<string, DrawnPiece[]> = {
  bridge: ['screen', 'desk', 'screen'], cabins: ['bed', 'bench', 'bed'], office: ['desk', 'shelf', 'bed'],
  mess: ['counter', 'table', 'stool'], bay: ['crate', 'screen', 'barrel'], garden: ['plant', 'bench', 'plant'],
  gym: ['bench', 'rail', 'bench'], observation: ['screen', 'chair', 'screen'],
  battery: ['screen', 'crate', 'screen'], 'med-bay': ['bed', 'shelf', 'bed'], 'flight-deck': ['crate', 'rail', 'crate'], workshop: ['bench', 'shelf', 'crate'], reactor: ['barrel', 'screen', 'barrel'],
  port: ['crate', 'sign', 'lantern'], market: ['stall', 'board', 'stall'], bar: ['counter', 'table', 'chair'],
  park: ['tree', 'bench', 'planter'],
}

export const shore = ['port', 'market', 'bar', 'park']
/** Which room somebody's in: ashore, the shore's places; aboard, the open room her ship spot belongs to (`rooms.ts`). */
export function roomOf(who: DayPerson, fitted: readonly string[], freed: readonly Room[] = []) {
  if (who.area === 'port') return ({ 'port-market': 'market', 'dock-bar': 'bar', lookout: 'park' } as Record<string, string>)[who.spot] ?? 'port'
  return roomFor(who.spot, openRooms(fitted, freed))
}

/** The deck, as far as it's open: the passage with the rooms aboard from the start and those fitted, and once a capital's freed, the lower
 * deck with what the freed places sent. */
export function layout(fitted: readonly string[], freed: readonly Room[] = []): Map<string, PlaceDesign> {
  const open = openRooms(fitted, freed), sent = ROOMS.filter((r) => r.from === 'freed' && open.includes(r.id)).map((r) => r.id as RoomId)
  const hall = [...open.filter((id) => id !== 'office' && !sent.includes(id)), ...(sent.length ? ['lower'] : [])]
  const links: Record<string, string[]> = { passage: hall, port: shore.slice(1), cabins: ['passage', 'office'], office: ['cabins'], ...(sent.length && { lower: ['passage', ...sent] }) }
  for (const room of hall) links[room] ??= ['passage']
  for (const room of sent) links[room] = ['lower']
  for (const room of shore.slice(1)) links[room] = ['port']
  return new Map(Object.entries(links).map(([id, exits]) => {
    const doors = exits.map((dest, i): PlaceDoor => {
      const side = ['s', 'n', 'w', 'e', 'w', 'e', 'n', 'n', 's'] as const
      const [x, z] = [[7, 9], [7, 0], [0, 3], [15, 3], [0, 7], [15, 7], [3, 0], [11, 0], [3, 9]][i]!
      return { id: dest, x: x!, z: z!, wide: 2, side: side[i]!, to: { place: dest, door: id } }
    })
    return [id, {
      id, kit: 'ship', ground: { f: { floor: 'floor' }, c: { floor: shore.includes(id) ? 'path' : 'rug' } },
      cells: ['################', ...Array<string>(2).fill('#ffffffffffffff#'), ...Array<string>(5).fill('#ffffccccccffff#'), '#ffffffffffffff#', '################']
        .map((row, z) => [...row].map((cell, x) => doors.some(d => x >= d.x && z >= d.z && x < d.x + (d.side === 'n' || d.side === 's' ? 2 : 1) && z < d.z + (d.side === 'w' || d.side === 'e' ? 2 : 1)) ? 'f' : cell).join('')),
      buildings: [], doors, start: { x: 7, z: 6, faces: 'back' },
      props: (furniture[id] ?? ['lamp', 'sign', 'lamp']).map((piece, i) => ({ piece, x: 3.5 + i * 4, z: 1.5 })),
      spots: Array.from({ length: 8 }, (_, i) => ({ id: `seat-${i}`, x: 3 + i % 4 * 3, z: i < 4 ? 3 : 7, faces: 'front' })),
      ...(!shore.includes(id) && { light: { morning: 'indoor', day: 'indoor', night: 'indoor-night' } }),
    } satisfies PlaceDesign]
  }))
}
