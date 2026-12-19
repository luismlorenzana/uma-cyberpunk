import { describe, expect, it } from 'vitest'
import { battle, unit } from '../../../../packages/battle/src/fixtures'
import { editionPartyFlag, type EditionCatalog, type EditionChapterPlan } from '@cyber/domain'
import { departEditionVoyage, dockEditionVoyage, editionAwaySeats, editionPassageChapterBlock, editionVoyageBlock, editionVoyageQuote,
  requestEditionPassageRelief, returnEditionVoyage, shuttleEditionCrew } from './expeditions'
import { freshEdition, parseEditionProgress, type EditionRun } from './progress'
import { repairEditionCutter } from './ports'

const manifest = Array.from({ length: 10 }, (_, index) => `seat-${index}`)
const homeFlags = [editionPartyFlag(1), editionPartyFlag(2)]
const reach = { id: 'landing', kind: 'reach', act: 'III', pair: 'pair-a', world: 'field', needs: ['gate'] } as EditionChapterPlan
const end = { ...reach, id: 'ending', kind: 'end', needs: [reach.id] } as EditionChapterPlan
const home = { ...reach, id: 'homecoming', kind: 'homecoming', world: 'home', needs: [end.id] } as EditionChapterPlan
const catalog = {
  parties: [{ number: 1, world: 'home', pair: 'pair-a', seats: [] }, { number: 2, world: 'home', pair: 'pair-a', seats: [] }],
  pairs: [{ id: 'pair-a', aboard: 'aboard', parties: [1, 2], flags: homeFlags, seats: manifest }],
  chapters: [{ kind: 'ship', party: 1, id: 'ship-1' }, { kind: 'ship', party: 2, id: 'ship-2' }, reach, end, home],
} as unknown as EditionCatalog

const setup = () => ({ ...freshEdition(), flags: homeFlags, completed: ['gate', 'aboard', 'ship-1', 'ship-2'],
  cutters: { 'pair-a': { commissioned: 0, integrity: 2, fuel: 0, provisions: 0 } } })
const atWatch = <T extends ReturnType<typeof freshEdition>>(state: T, absoluteWatch: number) =>
  ({ ...state, engineering: { ...state.engineering, absoluteWatch } })

describe('edition expedition passage', () => {
  it('funds the exact round trip once and tows a disabled cutter home after a reload', () => {
    const start = setup()
    expect(editionVoyageQuote(start, catalog, 'pair-a')?.gap).toEqual({ fuel: 2, provisions: 2, repairs: 6 })
    expect(departEditionVoyage(start, catalog, 'pair-a')).toBe(start)
    const support = requestEditionPassageRelief(start, catalog, 'pair-a')
    expect(support.cutters).toBe(start.cutters)
    expect(requestEditionPassageRelief(support, catalog, 'pair-a')).toBe(support)
    const departed = departEditionVoyage(support, catalog, 'pair-a')
    expect(departed.cutters?.['pair-a']).toMatchObject({ integrity: 8, fuel: 0, provisions: 0 })
    expect(departed.voyages?.['pair-a']?.reservedReturn).toMatchObject({ fuel: 1, provisions: 1 })
    expect(departEditionVoyage(departed, catalog, 'pair-a')).toBe(departed)
    expect(dockEditionVoyage(departed, 'pair-a')).toBe(departed)
    expect(editionPassageChapterBlock(departed, catalog, reach)).toBeTruthy()
    const resume = parseEditionProgress(JSON.parse(JSON.stringify(atWatch(departed, 1))))!
    const berthed = dockEditionVoyage(resume, 'pair-a')
    expect(editionPassageChapterBlock(berthed, catalog, reach)).toBe('')
    expect(editionPassageChapterBlock(berthed, catalog, home)).toBeTruthy()
    const worn = { ...berthed, cutters: { 'pair-a': { commissioned: 0, integrity: 2, fuel: 0, provisions: 0 } } }
    const outbound = returnEditionVoyage(worn, 'pair-a')
    expect(outbound.voyages?.['pair-a']?.arrival).toBe(3)
    expect(outbound.cutters).toBe(worn.cutters)
    const homePort = dockEditionVoyage(atWatch(outbound, 3), 'pair-a')
    expect(editionPassageChapterBlock(homePort, catalog, home)).toBe('')
    expect(homePort.completed).toEqual(start.completed)
  })

  it('keeps cutter movement blocked at a retry briefing for a paid ground operation', () => {
    const state = setup()
    const boarded = requestEditionPassageRelief(state, catalog, 'pair-a')
    const input = battle([unit('lead', 'squad', 0), unit('rival', 'enemy', 2)])
    const run: EditionRun = { release: 'fixture', chapter: reach.id, index: 0, flags: {}, victories: [],
      battle: { mission: 'board', input, actions: [], started: false, locked: true } }
    const retry = { ...boarded, runs: { [run.chapter]: run } }
    expect(editionVoyageBlock(retry, catalog, 'pair-a')).toMatch(/finish the active operation/)
    expect(departEditionVoyage(retry, catalog, 'pair-a')).toBe(retry)
  })

  it('lets a berthed crew recall and rejoin one seat and apply one exact emergency patch', () => {
    const start = setup()
    const departing = departEditionVoyage(requestEditionPassageRelief(start, catalog, 'pair-a'), catalog, 'pair-a')
    const docked = dockEditionVoyage(atWatch(departing, 1), 'pair-a')
    const leaving = shuttleEditionCrew(docked, 'pair-a', manifest[0]!)
    const recalled = atWatch(leaving, 2)
    expect(editionAwaySeats(recalled).size).toBe(9)
    expect(editionPassageChapterBlock(recalled, catalog, reach)).toMatch(/recalled/)
    const rejoining = shuttleEditionCrew(recalled, 'pair-a', manifest[0]!)
    expect(editionAwaySeats(rejoining).size).toBe(10)
    expect(editionPassageChapterBlock(atWatch(rejoining, 3), catalog, reach)).toBe('')
    const worn = { ...docked, cutters: { 'pair-a': { commissioned: 0, integrity: 3, fuel: 0, provisions: 0 } } }
    const patched = repairEditionCutter(worn, catalog, 'pair-a', true)
    expect(patched.cutters?.['pair-a']?.integrity).toBe(8)
    expect(repairEditionCutter(patched, catalog, 'pair-a', true)).toBe(patched)
  })
})
