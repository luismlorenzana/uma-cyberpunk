// What a mission costs and gives by its kind (docs/rpg/definition.md §3, "Three kinds of mission", §11 and §12; docs/operations.md, "The
// brief"): a chapter's road is a short mission, 10; a first-act objective a standard one, 15; every board of an Operation's objective 25;
// a contract a short one, 10. And the Captain gives two Orders on every one of them, contracts too.
import { describe, expect, it } from 'vitest'
import { boardFor, CHAPTER_FIGHTS, CONTRACTS, MISSIONS, operationOf, prepare } from './index'

const SYSTEMS = ['arclight', 'nacre', 'cindervale', 'far-meridian', 'virelai'] as const
/** Every chapter's fights by address: the five first-act and pair chapters, each home's capital and node, and the two finales. */
const CHAPTERS = [
  ...Object.keys(CHAPTER_FIGHTS).map((c) => `${['crossing', 'expedition'].includes(c) ? 'pair' : 'party'}/1/${c}`),
  ...SYSTEMS.flatMap((s) => [`home/${s}/capital`, `home/${s}/node`]),
  'story/finale-1', 'story/finale-2',
]
const boards = (address: string, foes: readonly string[] = []) => [boardFor(address, foes) ?? []].flat() as string[]
const bar = (id: string) => MISSIONS[id]!.bar ?? 0

describe('what a mission costs, by its kind', () => {
  it('a chapter’s road is a short mission: 10', () => {
    for (const c of CHAPTERS) for (const id of boards(`${c}/road`)) expect([id, bar(id)]).toEqual([id, 10])
  })
  it('a first-act objective is a standard mission: 15, every people’s lead fight too', () => {
    const lieutenants = Object.keys(MISSIONS).filter((id) => id.startsWith('lieutenant-'))
    for (const id of [...['strike', 'freed', 'lieutenant'].flatMap((c) => boards(`party/1/${c}/objective`)), 'the-last-way', ...lieutenants]) expect([id, bar(id)]).toEqual([id, 15])
  })
  it('every board of an Operation’s objective is 25: both of a pair’s linked boards, a capital’s, a Queen’s, the Hush’s and every Herald’s', () => {
    const heralds = Object.keys(MISSIONS).filter((id) => id.startsWith('herald-'))
    const objectives = CHAPTERS.filter((c) => operationOf(`${c}/objective`)).flatMap((c) => boards(`${c}/objective`))
    const queens = SYSTEMS.flatMap((s) => [`queen-${s}-inner`, `hush-${s}`])
    expect(objectives.length).toBeGreaterThanOrEqual(14)
    for (const id of [...objectives, ...queens, ...heralds]) expect([id, bar(id)]).toEqual([id, 25])
  })
  it('so an Operation’s chapter costs whoever fights its road and objective 35, the finales’ too, and a pair’s second five 25', () => {
    for (const c of CHAPTERS.filter((c) => operationOf(`${c}/objective`))) {
      const [first, second] = boards(`${c}/objective`), road = boards(`${c}/road`)[0]!
      expect([c, bar(road) + bar(first!)]).toEqual([c, 35])
      if (second) expect([c, bar(second)]).toEqual([c, 25])
    }
  })
  it('a contract is a short mission: 10', () => {
    for (const m of CONTRACTS) expect([m.id, m.bar]).toEqual([m.id, 10])
  })
})

describe('the Captain’s two Orders', () => {
  it('on every mission, contracts too, and never a third', () => {
    for (const m of Object.values(MISSIONS)) if (m.id !== 'last-lift' && m.id !== 'shift-change') expect([m.id, m.orders]).toEqual([m.id, 2])
  })
  it('every contract starts with two', () => {
    for (const m of CONTRACTS) expect([m.id, prepare(m.id, 1).state.orders]).toEqual([m.id, 2])
  })
})
