// A scene's fight and the save: it begins once, it's picked up where it was, and it's told to the rules and then to the scene.
import { MISSIONS, playTurn, reopen, rpg, wayOut, type RpgCommand, type RpgState } from '@cyber/rules/battle'
import { viewBond, type BattleReport, type World } from '@luismlorenzana/uma-engine'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { BattleProps } from './Battle'

const world = { random: () => () => 0.4, bond: (her: string) => viewBond(her, { tier: null, bar: 0 }) } as unknown as World
const here = vi.hoisted(() => ({ state: undefined as unknown, sent: [] as string[], shown: undefined as unknown, told: [] as unknown[] }))
vi.mock('./Battle', () => ({ Battle: (props: BattleProps) => { here.shown = props; return null } }))
vi.mock('@luismlorenzana/uma-engine/react', async (real) => ({
  ...(await real<object>()), usePlayer: () => ({ name: 'Rook', pronouns: 'they' }), Picture: () => null,
  useGame: () => ({
    state: () => here.state, library: { find: async () => undefined }, person: (id: string) => ({ name: `${id}, by name` }), sample: false, settings: { still: false }, hasSound: false, dev: false, go: () => {}, config: { words: { office: 'Captain' } },
    send: (command: RpgCommand) => { here.sent.push(command.type); try { const { state, events } = rpg.apply(here.state as RpgState, command, world); here.state = state; here.told.push(...(events ?? [])); return { ok: true } } catch (e) { return { ok: false, reason: (e as Error).message } } },
  }),
}))
const { default: StoryBattle } = await import('./StoryBattle')

let root: Root | undefined, done: BattleReport[]
const settle = async () => { for (let i = 0; i < 6; i += 1) await act(async () => { await new Promise((r) => setTimeout(r, 0)) }) }
const open = async (encounter = 'last-lift') => {
  await act(async () => root?.unmount())
  document.body.innerHTML = '<div id="root"></div>'
  root = createRoot(document.getElementById('root')!)
  const draw = () => act(async () => root!.render(<StoryBattle encounter={encounter} heroine="actor-1" onDone={(r) => done.push(r)} />))
  here.shown = undefined
  // The shell draws it again whenever the save moves, until there's a fight to see or something to press.
  for (let i = 0; i < 200 && !here.shown && !document.querySelector('button'); i += 1) { await draw(); await settle() }
}
const shown = () => here.shown as BattleProps, mine = () => (here.state as RpgState)
beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); Object.assign(here, { state: rpg.start(world), sent: [], shown: undefined, told: [] }); done = [] })
afterEach(async () => { await act(async () => root?.unmount()); vi.unstubAllGlobals() })

it('begins once, with her in the first seat and by her own name', async () => {
  await open()
  expect(here.sent).toEqual(['rpg/begin'])
  expect(shown().pace).toBe('quick')
  expect(mine().fight).toMatchObject({ encounter: 'last-lift', terms: { opening: 'short' }, who: { her: 'actor-1' } })
  expect([shown().cast('her').name, shown().cast('hand').name, shown().plain, shown().invented]).toEqual(['actor-1, by name', 'Crane hand', false, false])
})
it('picks up the same fight, at the same turn, after the game’s been closed', async () => {
  await open()
  const turn = wayOut(reopen(shown().fight).state).turn
  shown().keep.turn(turn)
  await open()
  expect(here.sent).toEqual(['rpg/begin', 'rpg/turn'])
  expect(shown().fight.turns).toEqual([turn])
})
it('won, it’s the rules that say what came home, Life that hears what it took, and the scene that goes on', async () => {
  await open()
  let f = reopen(shown().fight)
  while (!f.state.over) { const { turn } = wayOut(f.state); shown().keep.turn(turn); f = playTurn(f, turn).fight }
  await open()
  await act(async () => { shown().onDone({} as BattleReport); shown().onDone({} as BattleReport) })
  expect(done).toMatchObject([{ encounter: 'last-lift', won: true, fought: ['actor-1'] }])
  expect([mine().fight, mine().bag, mine().won]).toEqual([undefined, {}, { 'last-lift': 1 }])
  expect(here.told).toMatchObject([{ type: 'battle/done', report: { won: true } }])
})
it('teaches nobody twice', async () => {
  here.state = { ...rpg.start(world), won: { 'last-lift': 1 } }
  await open()
  expect([shown().plain, shown().pace]).toEqual([true, 'quick'])
})
it('lets the story go on past a fight that isn’t built, or that needs more of them than there are', async () => {
  for (const encounter of ['party/1/strike/road', Object.keys(MISSIONS).at(-1)!, 'dry-lock']) {
    here.sent = []
    await open(encounter)
    const button = document.querySelector('button')!
    expect([button.textContent, here.sent]).toEqual(['Hold them off', []])
    await act(async () => button.click())
    expect(done.at(-1)).toMatchObject({ encounter, won: true })
  }
})
