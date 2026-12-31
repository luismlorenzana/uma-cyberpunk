// A sortie from the ship's bridge (docs/bridge.md): four of a pair at the stations, the bridge fight, then the other five down to the
// board below, as the sortie left it.
import { rpg, type Approach, type RpgCommand, type RpgState } from '@cyber/rules/battle'
import { viewBond, type World } from '@luismlorenzana/uma-engine'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { SavedSortie } from './Bridge'

const world = { random: () => () => 0.4, bond: (her: string) => viewBond(her, { tier: null, bar: 0 }) } as unknown as World
const party = (n: number, who: string, sister: number) => ({ number: n, members: [1, 2, 3, 4, 5].map((i) => `${who}${i}`), sister })
const here = vi.hoisted(() => ({ state: undefined as unknown, sent: [] as string[], bridge: undefined as unknown, below: undefined as unknown, went: '', aboard: ['a1'] as string[] }))
vi.mock('./Bridge', () => ({ Bridge: (props: unknown) => { here.bridge = props; return null } }))
vi.mock('./StoryBattle', () => ({ default: (props: unknown) => { here.below = props; return null } }))
vi.mock('@luismlorenzana/uma-engine/react', async (real) => ({
  ...(await real<object>()), usePlayer: () => ({ name: 'Rook' }),
  useGame: () => ({ bond: (her: string) => viewBond(her, her === 'b1' ? { tier: 'true-love', bar: 90 } : { tier: null, bar: 0 }), config: { words: { office: 'Captain' } },
    state: (id: string) => (id === 'rpg' ? here.state : id === 'life' ? { bonds: Object.fromEntries(here.aboard.map((her) => [her, { aboard: true, bar: 60 }])) } : undefined),
    library: { find: async (id: string) => ({ 'party/1': { data: party(1, 'a', 2) }, 'party/2': { data: party(2, 'b', 1) }, 'party/3': { data: party(3, 'c', 4) }, 'party/4': { data: party(4, 'd', 3) } } as Record<string, unknown>)[id] },
    person: (id: string) => ({ name: `${id}, by name`, party: 'abcd'.indexOf(id[0]!) + 1 }), hasSound: false, settings: { still: false }, go: (to: string) => { here.went = to },
    send: (command: RpgCommand) => { here.sent.push(command.type); try { here.state = rpg.apply(here.state as RpgState, command, world).state; return { ok: true } } catch (e) { return { ok: false, reason: (e as Error).message } } },
  }),
}))
const { default: Sortie, Flight, stationsFor } = await import('./Sortie')

let root: Root | undefined
const settle = async () => { for (let i = 0; i < 6; i += 1) await act(async () => { await new Promise((r) => setTimeout(r, 0)) }) }
const open = async () => {
  await act(async () => root?.unmount())
  document.body.innerHTML = '<div id="root"></div>'
  root = createRoot(document.getElementById('root')!)
  // Until there's something to look at: the crew's seats, the choice of pair, the bridge, or the board below. A slow runner takes longer.
  for (let i = 0; i < 200; i += 1) { await act(async () => root!.render(<Sortie />)); await settle(); if (document.querySelector('.rg-seat, [aria-label="Which pair"], .rg-title button') || here.bridge || here.below) break }
}
const bridge = () => here.bridge as { saved: SavedSortie; onRound: (s: SavedSortie) => void; onDone: (a: Approach) => void }
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => new Proxy({}, { get: () => () => ({ data: new Uint8ClampedArray(4 * 128 * 128) }), set: () => true }) as never)
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('')
  Object.assign(here, { state: rpg.start(world), sent: [], bridge: undefined, below: undefined, went: '', aboard: ['a1'] })
})
afterEach(async () => { await act(async () => root?.unmount()); vi.unstubAllGlobals(); vi.restoreAllMocks() })

it('puts each of the four at the station she’s made for, where she can be, and the fifth below', () => {
  // In her party's order, the Launcher, the Thruster, the Bulwark, the Deck and the Med.
  expect(stationsFor(['l', 't', 'b', 'd', 'm'])).toEqual(['t', 'l', 'b', 'd', 'm'])
})
it('flies four of the second party, then sends the first party’s five down to the board below', async () => {
  await open()
  expect(document.querySelectorAll('.rg-seat')).toHaveLength(5)
  expect(document.body.textContent).toContain('Stays below')
  await act(async () => { [...document.querySelectorAll('button')].find((b) => b.textContent === 'Fly')!.click() })
  expect((here.state as RpgState).sortie).toMatchObject({ picket: 'picket', who: { helm: 'b2', guns: 'b1', shields: 'b3', engineering: 'b4' }, crew: { helm: 'thruster', guns: 'launcher', shields: 'bulwark', engineering: 'deck' } })
  await open()
  const orders = [{ do: 'close' }, { do: 'raise', side: 'bow' }, { do: 'fire', at: 'engines' }] as const
  for (let i = 0; i < 2; i += 1) { await act(async () => bridge().onRound({ rounds: [...bridge().saved.rounds, orders], rewinds: 0 })); await open() }
  await act(async () => bridge().onDone({ broken: ['engines'], low: false, quick: true, hard: false, site: 'gate' }))
  expect(here.sent).toEqual(['rpg/embark', 'rpg/sail', 'rpg/sail', 'rpg/land'])
  expect((here.state as RpgState).approach).toMatchObject({ below: 'dry-lock', approach: { broken: ['engines'], site: 'gate' } })
  await open()
  expect(here.below).toMatchObject({ encounter: 'dry-lock', heroine: 'a1' })
})

it('asks which pair flies when there’s more than one aboard, and keeps who went down in the save (docs/bridge.md)', async () => {
  here.aboard = ['a1', 'c1']
  await open()
  const press = (text: string) => act(async () => { [...document.querySelectorAll('button')].find((b) => b.textContent?.startsWith(text))!.click() })
  expect([...document.querySelectorAll('[aria-label="Which pair"] button')].map((b) => b.textContent)).toEqual(['a1, by name’s five go downb1, by name’s party flies', 'c1, by name’s five go downd1, by name’s party flies'])
  await press('c1')
  expect(document.querySelectorAll('.rg-seat')).toHaveLength(5)
  expect(document.body.textContent).toContain('c1, by name’s five go down')
  await press('Fly')
  expect((here.state as RpgState).sortie).toMatchObject({ who: { helm: 'd2', guns: 'd1' }, down: 'c1' })
  // Closed and opened again, it's the same pair, flying.
  await open()
  expect(here.bridge).toBeDefined()
  const orders = [{ do: 'close' }, { do: 'raise', side: 'bow' }, { do: 'fire', at: 'engines' }] as const
  for (let i = 0; i < 2; i += 1) { await act(async () => bridge().onRound({ rounds: [...bridge().saved.rounds, orders], rewinds: 0 })); await open() }
  await act(async () => bridge().onDone({ broken: ['engines'], low: false, quick: true, hard: false, site: 'gate' }))
  expect((here.state as RpgState).approach).toMatchObject({ below: 'dry-lock', down: 'c1' })
  await open()
  expect(here.below).toMatchObject({ encounter: 'dry-lock', heroine: 'c1' })
})
it('offers both ways round when both of a pair are aboard', async () => {
  here.aboard = ['a1', 'b1']
  await open()
  expect([...document.querySelectorAll('[aria-label="Which pair"] button')].map((b) => b.textContent?.split('’s')[0])).toEqual(['a1, by name', 'b1, by name'])
})

it('says what’s lit at each station on the crew’s briefing, and flies with it from Life (docs/bridge.md)', async () => {
  await open()
  expect(document.body.textContent).toContain('You can call her name')
  await act(async () => { [...document.querySelectorAll('button')].find((b) => b.textContent === 'Fly')!.click() })
  expect((here.state as RpgState).sortie!.perks).toBeUndefined()
  await open()
  expect(bridge()).toMatchObject({ voice: expect.any(Function) })
})

it('shows the ledger before every sortie that reads the stores, the later acts’ picket-flown ones too, and not before a patrol (#386)', async () => {
  for (const [id, shown] of [['palinode', true], ['picket', true], ['patrol-1', false]] as const) {
    await act(async () => root?.unmount())
    document.body.innerHTML = '<div id="root"></div>'
    root = createRoot(document.getElementById('root')!)
    for (let i = 0; i < 50 && !document.querySelector('.rg-title, [aria-label="The ledger"]'); i += 1) { await act(async () => root!.render(<Flight id={id} up={['a1', 'a2', 'a3', 'a4', 'a5']} down="a1" onBack={() => {}} />)); await settle() }
    expect(!!document.querySelector('[data-ledger]'), id).toBe(shown)
  }
})
