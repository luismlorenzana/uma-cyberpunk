import { describe, expect, it } from 'vitest'
import { startBattle } from '@cyber/battle'
import { checksReport } from './check'
import { editionPartyFlag, editionReady, type EditionCatalog, type EditionChapterPlan, type EditionParty } from './edition'
import { editionBattle } from './edition-battle'
import { parsePack } from './parse'
import type { Mission } from './types'

const roles = ['vanguard', 'striker', 'gunner', 'netrunner', 'medic'] as const
const party: EditionParty = { number: 1, system: 'system', world: 'world', wave: 1, pair: 'sisters', sister: 2, leader: 'unit-3',
  seats: roles.map((role, i) => ({ id: `unit-${i}`, name: `Seat ${i + 1}`, speaker: i + 1000, role,
    board: (['uma', 'gen', 'group-4', 'group-3', 'group-5'] as const)[i]!, job: 'engineer' })) }
const catalog: EditionCatalog = {
  schemaVersion: 1, partyRevision: 1, canonRevision: 1, parties: [party],
  pairs: [{ id: 'sisters', system: 'system', parties: [1, 2], seats: [], aboard: 'ne-board', flags: [editionPartyFlag(1), editionPartyFlag(2)] }],
  enemies: [{ system: 'system', people: 'people', rank: 'lieutenant', slug: 'opponent-fixture', name: 'Lieutenant', party: 1 }],
  chapters: [], scenarios: {}, placeholders: [],
}

describe('edition frame', () => {
  it('accepts bare chapter prerequisites for a partial edition without changing the live Chapter 1 rule', () => {
    const chapter = (id: string, needs: string[]) => ({ schemaVersion: 1, id, world: 'world', number: 1, danger: 1, leads: [1000], needs,
      scenes: [{ id: 'fixture-scene', place: 'port', trigger: { talk: 'port' }, cast: [{ outfit: 1000 }], steps: [{ narrate: 'Fixture text.' }] }] })
    const files = {
      'casting.json': { schemaVersion: 1, leads: [{ world: 'world', outfit: 1000 }] },
      'worlds/world.json': { schemaVersion: 1, id: 'world', locations: [{ id: 'port', danger: 1 }], factions: [] },
      'chapters/ne-fixture.json': chapter('ne-fixture', ['ne-not-yet-delivered']),
    }
    const result = parsePack(files)
    expect(result.errors).toEqual([])
    expect(checksReport(result.pack, [], '').findings.filter(issue => issue.level === 'error')).toEqual([])
    const legacy = parsePack({ ...files, 'chapters/fixture.json': chapter('fixture', []) })
    expect(checksReport(legacy.pack, [], '').findings.find(issue => issue.level === 'error')?.message).toContain('aboard')
  })

  it('requires both recorded boarding flags for an Act II party', () => {
    const plan: EditionChapterPlan = { id: 'ne-ship', kind: 'ship', act: 'II', stage: 'ne3', party: 1, world: 'world',
      number: 9, danger: 1, cast: [], leads: [], flags: [], needs: ['ne-board'], battles: 0 }
    expect(editionReady(plan, catalog, [], catalog.pairs[0]!.flags)).toBe(false)
    expect(editionReady(plan, catalog, ['ne-board'], [editionPartyFlag(1)])).toBe(false)
    expect(editionReady(plan, catalog, ['ne-board'], catalog.pairs[0]!.flags)).toBe(true)
  })

  it('fields five peers and resolves an exact boss slug into an engine battle', () => {
    const mission: Mission = { id: 'test-operation', brief: 'Fixture board.', place: 'port', objective: { kind: 'defeat-leader' },
      enemies: [{ slot: 'boss', pool: ['opponent-fixture'] }], fixedSquad: null, side: [] }
    const input = editionBattle(catalog, party, mission)
    expect(input.units.filter(unit => unit.side === 'squad').map(unit => [unit.ref?.id, !!unit.leader]))
      .toEqual(party.seats.map(seat => [seat.id, false]))
    expect(input.units.find(unit => unit.leader)?.ref?.id).toBe('opponent-fixture')
    expect(startBattle(input).state.units).toHaveLength(8)
    expect(() => editionBattle(catalog, party, { ...mission, enemies: [{ slot: 'boss', pool: ['outside-register'] }] })).toThrow('named opponent')
  })
})
