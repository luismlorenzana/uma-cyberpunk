import { describe, expect, it } from 'vitest'
import { EDITION_BOARDS, editionPartyFlag, type EditionCatalog, type EditionPair, type EditionParty } from './edition'
import { editionRooms, editionRoster, moveEditionCabin, parseEditionHousing, reconcileEditionHousing } from './edition-housing'

const parties: EditionParty[] = Array.from({ length: 50 }, (_, index) => {
  const number = index + 1
  return { number, system: 'system', world: 'world', wave: 1, pair: `pair-${Math.ceil(number / 2)}`,
    sister: number % 2 ? number + 1 : number - 1, leader: String(2000 + number),
    seats: EDITION_BOARDS.map((board, i) => {
      const speaker = i ? `fixture-${number}-${board}` : 2000 + number
      return { id: String(speaker), board, speaker, name: `Seat ${number} ${i}`, role: 'vanguard', job: 'engineer' }
    }) }
})
const pairs: EditionPair[] = Array.from({ length: 25 }, (_, i) => {
  const a = parties[i * 2]!, b = parties[i * 2 + 1]!
  return { id: a.pair, system: a.system, parties: [a.number, b.number], aboard: `ne-boarding-${i + 1}`,
    flags: [editionPartyFlag(a.number), editionPartyFlag(b.number)], seats: [...a.seats, ...b.seats].map(seat => seat.id) }
})
const catalog: EditionCatalog = { schemaVersion: 1, partyRevision: 1, canonRevision: 1, parties, pairs,
  enemies: [], chapters: [], scenarios: {}, placeholders: [] }
const roster = (members: EditionPair[]) => editionRoster(catalog, members.map(pair => pair.aboard), members.flatMap(pair => pair.flags))
const used = (assignments: Record<string, string>, prefix: string) => Object.values(assignments).filter(room => room.startsWith(prefix)).length

describe('edition housing', () => {
  it('makes a family of ten residents only after the boarding completion and both flags', () => {
    const pair = pairs[0]!
    for (const rows of [editionRoster(catalog, [pair.aboard], [pair.flags[0]]), editionRoster(catalog, [], pair.flags)]) {
      expect(rows.filter(row => row.boarding === 'partial')).toHaveLength(10)
      expect(rows.filter(row => row.boarding === 'aboard')).toHaveLength(0)
    }
    const rows = roster([pair])
    expect(rows.filter(row => row.boarding === 'aboard')).toHaveLength(10)
    const housing = reconcileEditionHousing(parseEditionHousing(undefined), rows)
    expect(used(housing.assignments, 'quarters:')).toBe(10)
    expect(Object.keys(housing.assignments)).toEqual(expect.arrayContaining(pair.seats))
    expect(reconcileEditionHousing(housing, rows)).toBe(housing)
  })

  it('reserves cabins by boarding order, then fills both habitats for all 250', () => {
    const order = [...pairs].reverse()
    const first = reconcileEditionHousing(parseEditionHousing(null), roster(order.slice(0, 1)))
    const core = reconcileEditionHousing(first, roster(order.slice(0, 6)))
    expect(used(core.assignments, 'quarters:')).toBe(20)
    expect(used(core.assignments, 'reserve:')).toBe(30)
    expect(Object.keys(core.assignments)).toHaveLength(50)
    const onlyA = reconcileEditionHousing({ ...core, installed: ['habitat-a'] }, roster(order))
    expect(used(onlyA.assignments, 'habitat-a:')).toBe(100)
    for (const [id, room] of Object.entries(core.assignments)) {
      expect(onlyA.assignments[id]?.startsWith(room.startsWith('reserve:') ? 'habitat-a:' : 'quarters:')).toBe(true)
    }
    const all = reconcileEditionHousing({ ...onlyA, installed: ['habitat-b', 'habitat-a'] }, roster(order))
    const last = Object.values(all.assignments)
    expect(last).toHaveLength(250)
    expect(new Set(last).size).toBe(250)
    expect(used(all.assignments, 'reserve:')).toBe(0)
    expect(editionRooms(all).filter(room => room.module !== 'reserve').length - last.length).toBe(30)
    for (const [id, room] of Object.entries(first.assignments)) expect(all.assignments[id]).toBe(room)
  })

  it('keeps a blocked move atomic and repairs invalid or duplicate reservations', () => {
    const rows = roster(pairs.slice(0, 1))
    const residents = rows.filter(row => row.boarding === 'aboard')
    const a = residents[0]!.seat.id, b = residents[1]!.seat.id
    const restored = reconcileEditionHousing(parseEditionHousing({ assignments: { [a]: 'quarters:10', [b]: 'quarters:10', outsider: 'reserve:1' } }), rows)
    expect(Object.keys(restored.assignments)).toHaveLength(10)
    expect(new Set(Object.values(restored.assignments)).size).toBe(10)
    expect(restored.assignments.outsider).toBeUndefined()
    expect(moveEditionCabin(restored, rows, a, restored.assignments[b]!)).toBe(restored)
    expect(moveEditionCabin(restored, rows, a, 'habitat-b:1')).toBe(restored)
    expect(moveEditionCabin(restored, rows, 'outsider', 'quarters:20')).toBe(restored)
    const prior = restored.assignments[a]
    const moved = moveEditionCabin(restored, rows, a, 'quarters:20')
    expect(moved.assignments[a]).toBe('quarters:20')
    expect(Object.values(moved.assignments)).not.toContain(prior)
    expect(moved.assignments[b]).toBe(restored.assignments[b])
  })
})
