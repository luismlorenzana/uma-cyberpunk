// A hand at her post, on the screen (docs/life.md, "Watches and ports"): the on-watch door and the watch bill both offer it to whoever's
// on watch, and it gives what Life gives a hand. A post and a swap change who a hand finds.
import { partyPiece, type World } from '@luismlorenzana/uma-engine'
import { STRANGER, type LifeState } from '@luismlorenzana/uma-life'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { roster } from '../roster'
import { empty, ship, type Ship } from './ship'
import { onDuty } from './watch'

const crew = Array.from({ length: 10 }, (_, i) => `crew-${i}`)
function lifeOf(): LifeState {
  const cast = Object.fromEntries(crew.map((id) => [id, { party: 1 }]))
  const bonds = Object.fromEntries(crew.map((id) => [id, { ...STRANGER, tier: 'friend' as const, aboard: true as const }]))
  return { ...roster.start({ game: 'cyberpunk', random: () => () => 0.3 } as unknown as World), cast, bonds }
}
const here = vi.hoisted(() => ({ saves: {} as Record<string, unknown>, path: '', went: '', library: {} }))
const world = { read: (id: string) => here.saves[id], game: 'cyberpunk' } as unknown as World
vi.mock('@luismlorenzana/uma-engine/react', async (real) => ({
  ...(await real<object>()),
  useGame: () => ({
    path: here.path, state: (id: string) => here.saves[id], person: (id: string) => ({ name: `${id}, by name` }),
    library: here.library,
    session: { play: async () => ({ ok: true }) }, go: (to: string) => { here.went = to },
    send: (command: { type: string }) => {
      try {
        if (command.type.startsWith('life/')) here.saves.life = roster.apply(here.saves.life as LifeState, command as never, world).state
        else here.saves.ship = ship.apply(here.saves.ship as Ship, command as never, world).state
        return { ok: true }
      } catch (e) { return { ok: false, reason: (e as Error).message, code: 'refused' } }
    },
  }),
}))
here.library = { find: async (id: string, kind: string) => kind === 'party' && id === partyPiece(1) ? { data: { number: 1, home: 'a', pair: 1 } } : undefined, place: async () => ({ name: 'A' }) }
const { withChapters } = await import('../Campaign')
const { default: Watches } = await import('./Watches')
const Day = withChapters(() => <p>The day</p>)

let root: Root | undefined
const settle = async () => { for (let i = 0; i < 4; i += 1) await act(async () => { await new Promise((r) => setTimeout(r, 0)) }) }
async function show(screen: 'door' | 'bill') {
  if (!root) { document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!) }
  await act(async () => root!.render(screen === 'door' ? <Day /> : <Watches />))
  await settle()
}
const press = async (selector: string, screen: 'door' | 'bill') => { await act(async () => (document.querySelector(selector) as HTMLButtonElement).click()); await show(screen) }
const barOf = (id: string) => (here.saves.life as LifeState).bonds[id]!.bar

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  here.saves = { life: lifeOf(), ship: empty, story: { played: [], facts: {} } }
  here.went = ''
})
afterEach(async () => { await act(async () => root?.unmount()); root = undefined; vi.unstubAllGlobals() })

it('lends a hand from the on-watch door, and it gives what a hand gives', async () => {
  const life = here.saves.life as LifeState, duty = crew.find((id) => onDuty(life, id))!
  here.path = `life/visit/${duty}`
  await show('door')
  expect(document.querySelector('.cp-call-door p')?.textContent).toBe('On watch')
  await press('[data-hand]', 'door')
  expect(barOf(duty)).toBeGreaterThanOrEqual(15)
  expect(document.querySelector('[data-hand][role=status]')?.textContent).toBe(`You stood part of her watch with ${duty}, by name. Morale +${barOf(duty)}.`)
  expect((here.saves.life as LifeState).visited).toEqual([duty])
})

it('lends a hand from the watch bill to whoever’s on watch, and only them', async () => {
  const life = here.saves.life as LifeState, duty = crew.filter((id) => onDuty(life, id))
  await show('bill')
  const offered = [...document.querySelectorAll('.cp-rota li')].filter((li) => li.querySelector('[data-hand]')).map((li) => li.querySelector('button')!.textContent)
  expect(offered.sort()).toEqual(duty.map((id) => `${id}, by name`).sort())
  await press('.cp-rota li [data-hand]', 'bill')
  const lent = duty.find((id) => (here.saves.life as LifeState).visited.includes(id))!
  expect(barOf(lent)).toBeGreaterThanOrEqual(15)
  expect(document.querySelector('.cp-bill [role=status]')?.textContent).toContain('You stood part of her watch with')
})

it('finds her at her post when she’s posted, and the one covering a swap, from the door', async () => {
  const life = here.saves.life as LifeState, free = crew.filter((id) => !onDuty(life, id)), duty = crew.find((id) => onDuty(life, id))!
  here.saves.ship = { ...empty, posts: { garden: { id: free[0]!, since: life.day } }, exchange: { day: life.day, cover: free[1]!, relieved: duty } }
  for (const who of [free[0]!, free[1]!]) {
    here.path = `life/visit/${who}`
    await show('door')
    await press('[data-hand]', 'door')
    expect(document.querySelector('[role=alert]')?.textContent ?? '').toBe('')
    expect(barOf(who)).toBeGreaterThanOrEqual(15)
  }
  // Relieved, she's off: no door, the day and Life's own visit.
  here.path = `life/visit/${duty}`
  await show('door')
  expect(document.querySelector('.cp-call-door')).toBeNull()
})
