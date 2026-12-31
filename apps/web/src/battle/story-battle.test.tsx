// A scene's fight and the save: it begins once, it's picked up where it was, and it's told to the rules and then to the scene.
import { ANYWAY, careful, MISSIONS, NEW_CREW, playTurn, reopen, reopenSortie, rpg, wayOut, type Command, type RpgCommand, type RpgState } from '@cyber/rules/battle'
import { HABIT } from './words'
import { viewBond, type BattleReport, type World } from '@luismlorenzana/uma-engine'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BattleProps } from './Battle'

const world = { random: () => () => 0.4, bond: (her: string) => viewBond(her, { tier: null, bar: 0 }) } as unknown as World
const here = vi.hoisted(() => ({ state: undefined as unknown, sent: [] as string[], shown: undefined as unknown, told: [] as unknown[], parties: {} as Record<string, unknown>, bars: {} as Record<string, number> }))
vi.mock('./Battle', () => ({ Battle: (props: BattleProps) => { here.shown = props; return null } }))
vi.mock('@luismlorenzana/uma-engine/react', async (real) => ({
  ...(await real<object>()), usePlayer: () => ({ name: 'Rook' }), Picture: () => null,
  useGame: () => ({ bond: (her: string) => viewBond(her, { tier: null, bar: 0 }),
    state: (id: string) => (id === 'rpg' ? here.state : id === 'life' ? { bonds: Object.fromEntries(Object.entries(here.bars).map(([her, bar]) => [her, { bar }])) } : undefined),
    library: { find: async (id: string) => (here.parties[id] ? { data: here.parties[id] } : undefined) }, person: (id: string) => ({ name: `${id}, by name`, party: id.startsWith('b') ? 2 : 1, home: 'nacre' }), sample: false, settings: { still: false }, hasSound: false, dev: false, go: () => {}, config: { words: { office: 'Captain' } },
    send: (command: RpgCommand) => { here.sent.push(command.type); try { const { state, events } = rpg.apply(here.state as RpgState, command, world); here.state = state; here.told.push(...(events ?? [])); return { ok: true } } catch (e) { return { ok: false, reason: (e as Error).message } } },
  }),
}))
const { default: StoryBattle } = await import('./StoryBattle')

let root: Root | undefined, done: BattleReport[]
const settle = async () => { for (let i = 0; i < 6; i += 1) await act(async () => { await new Promise((r) => setTimeout(r, 0)) }) }
const open = async (encounter = 'last-lift', heroine = 'actor-1') => {
  await act(async () => root?.unmount())
  document.body.innerHTML = '<div id="root"></div>'
  root = createRoot(document.getElementById('root')!)
  const draw = () => act(async () => root!.render(<StoryBattle encounter={encounter} heroine={heroine} onDone={(r) => done.push(r)} />))
  here.shown = undefined
  // The shell draws it again whenever the save moves, until there's a fight to see or something to press.
  for (let i = 0; i < 200 && !here.shown && !document.querySelector('button'); i += 1) { await draw(); await settle() }
}
const shown = () => here.shown as BattleProps, mine = () => (here.state as RpgState)
/** `close+fire:guns / flak`: a sortie's rounds, as the bridge's own tests write them (`warships.test.ts` keeps three under each ship). */
const read = (line: string): Command[][] => line.split(' / ').map((r) => r.split('+').filter(Boolean).map((c) => { const [k, v] = c.split(':'); return (k === 'fire' ? { do: k, at: v } : k === 'raise' ? { do: k, side: v } : k === 'turn' ? { do: k, to: v } : k === 'mend' ? { do: k, station: v } : { do: k }) as Command }))
beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); Object.assign(here, { state: rpg.start(world), sent: [], shown: undefined, told: [], parties: {}, bars: {} }); done = [] })
afterEach(async () => { await act(async () => root?.unmount()); vi.unstubAllGlobals() })

it('begins once, with her in the first seat and by her own name', async () => {
  await open()
  expect(here.sent).toEqual(['rpg/begin'])
  expect(shown().portrait?.('actor-1')).toMatchObject({
    props: { slot: { kind: 'portrait', subject: 'actor-1', look: 'combat', mood: 'determined' } },
  })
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

describe('a chapter’s fight (docs/operations.md)', () => {
  const party = (n: number, who: string, sister: number) => ({ number: n, members: [1, 2, 3, 4, 5].map((i) => `${who}${i}`), sister })
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => new Proxy({}, { get: () => () => ({ data: new Uint8ClampedArray(4 * 128 * 128) }), set: () => true }) as never)
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('')
    here.parties = { 'party/1': party(1, 'a', 2), 'party/2': party(2, 'b', 1), 'brief/1': { title: '', place: 'here', cast: [], steps: [{ narrate: 'The brief, from the pack.' }] } }
    here.bars = { a1: 80, a2: 20, a3: 60, a4: 90, a5: 50, b1: 70, b2: 70, b3: 70, b4: 70, b5: 70 }
  })
  const press = (text: string) => act(async () => { [...document.querySelectorAll('button')].find((b) => b.textContent?.startsWith(text))!.click() })
  const seat = (i: number) => act(async () => { (document.querySelectorAll('.rg-seat')[i] as HTMLButtonElement).click() })
  it('is briefed: the pack’s line, who needs time aboard, who goes where and where they come down', async () => {
    await open('party/1/strike/road', 'a1')
    expect(here.sent).toEqual([])
    const page = document.body.textContent!
    expect(page).toContain('The brief, from the pack.')
    expect(page).toContain('Defeat them all')
    expect(document.querySelectorAll('.rg-seat')).toHaveLength(5)
    expect(document.querySelectorAll('[data-tired]')).toHaveLength(1)
    await seat(0); await seat(1)
    await press('From the left')
    await press('Go')
    expect(mine().fight).toMatchObject({ encounter: 'the-sweep', who: { her: 'a2', blade: 'a1', gun: 'a3' }, terms: { landing: 1 } })
  }, 60_000)
  it('brings her own sheet from the pack, and what the crew’s grown into from the save (docs/rpg/definition.md §9 and §10)', async () => {
    here.parties['sheet/a1'] = { role: 'deck', stats: { speed: 5, stamina: 1, power: 3, guts: 3, wit: 3 }, habit: 'first-in', signature: { shape: 'cone', twist: 'soak' } }
    here.state = { ...rpg.start(world), crew: { ...NEW_CREW, missions: 3 } }
    await open('party/1/strike/road', 'a1')
    expect(document.body.textContent).toContain('Crew level 4')
    expect(document.body.textContent).toContain(HABIT['first-in'])
    await press('Go')
    expect(mine().fight!.crew!['her']).toMatchObject({ level: 4, sheet: { id: 'a1', habit: 'first-in', role: 'deck' } })
  }, 60_000)
  it('flies a capital’s keel ship first, stops to repair if they want, and the Herald’s fought under what’s left (docs/bridge.md)', async () => {
    await open('home/nacre/capital/objective', 'a1')
    // Her sister party at the stations, before anybody's briefed for the capital.
    expect(document.body.textContent).toContain('The keel ship')
    expect(document.body.textContent).toContain('Break her guns before she shuts the lane')
    expect(document.querySelectorAll('.rg-seat')).toHaveLength(5)
    // Flown and landed (the bridge itself is `bridge.test.tsx`'s): the lane's held, because her relay and both her guns are gone.
    const crew = { helm: 'launcher', guns: 'thruster', shields: 'deck', engineering: 'bulwark' } as const, who = { helm: 'b1', guns: 'b2', shields: 'b3', engineering: 'b4' }
    const line = read('reroute+raise:port+raise:bow+raise:starboard / close+raise:bow+fire:relay+fire:relay / turn:port+close+raise:bow+flak / raise:starboard+fire:guns+fire:guns / turn:bow+fire:tail+fire:tail')
    let s = rpg.apply(here.state as RpgState, { type: 'rpg/embark', picket: 'warship-nacre', who, crew }, world).state
    for (const orders of line) s = rpg.apply(s, { type: 'rpg/sail', orders: [...orders] }, world).state
    here.state = rpg.apply(s, { type: 'rpg/land' }, world).state
    await open('home/nacre/capital/objective', 'a1')
    expect(document.body.textContent).toContain('Stop to repair')
    await press('Stop to repair')
    expect(mine().approach!.approach).toMatchObject({ repaired: true, low: false, quick: false })
    await open('home/nacre/capital/objective', 'a1')
    expect(document.body.textContent).toContain('You stopped to repair')
    await press('Go')
    expect(mine().fight).toMatchObject({ encounter: 'capital-nacre', approach: { repaired: true } })
    // Her guns are gone, so nothing's shelling them, and her relay's gone, so no turrets wake.
    const under = reopen(mine().fight!).state.mission
    expect([under.changes?.some((c) => c.id === 'landing') ?? false, under.units.some((u) => u.id.startsWith('turret'))]).toEqual([false, false])
  }, 60_000)
  it('briefs the board under the deck’s sortie too, with the Operation’s repair stop (docs/bridge.md)', async () => {
    const who = { helm: 'b1', guns: 'b2', shields: 'b3', engineering: 'b4' }, crew = { helm: 'launcher', guns: 'thruster', shields: 'deck', engineering: 'bulwark' } as const
    // Never got there, and went down anyway: the stop gives the Order back.
    let s = rpg.apply(here.state as RpgState, { type: 'rpg/embark', picket: 'picket', who, crew, down: 'a1' }, world).state
    while (!reopenSortie(s.sortie!).ship.over) s = rpg.apply(s, { type: 'rpg/sail', orders: [] }, world).state
    here.state = rpg.apply(s, { type: 'rpg/land', anyway: true }, world).state
    await open('dry-lock', 'a1')
    expect(here.sent).toEqual([])
    expect(document.body.textContent).toContain('Your hull’s badly hit')
    await press('Stop to repair')
    expect(mine().approach!.approach).toMatchObject({ repaired: true, low: false })
    await open('dry-lock', 'a1')
    await press('Go')
    expect(mine().fight).toMatchObject({ encounter: 'dry-lock', approach: { repaired: true, low: false } })
  }, 60_000)
  it('briefs an Operation’s next board with what carried, and its one stop on the ground (docs/rpg/definition.md §3)', async () => {
    const operation = 'home/arclight/node'
    here.state = { ...rpg.start(world), carried: { operation, worn: { a1: { broken: ['left', 'legs'], charge: 0 }, a2: { broken: ['core'], charge: 1 } } } }
    await open(`${operation}/objective`, 'a1')
    expect(here.sent).toEqual([])
    const page = () => document.body.textContent!
    expect(page()).toContain('3 parts cracked from before')
    expect(page()).toContain('Cracked: Free arm, Legs')
    expect(page()).toContain('Stand a2, by name up')
    // Mend two: pick them, and it's the stop.
    await press('Mend 2 parts')
    await act(async () => { [...document.querySelectorAll('[role="group"] button')].slice(0, 2).forEach((b) => (b as HTMLButtonElement).click()) })
    await press('Mend both')
    expect(mine().carried).toMatchObject({ stopped: true, worn: { a1: { broken: [] }, a2: { broken: ['core'] } } })
    await open(`${operation}/objective`, 'a1')
    expect(page()).not.toContain('Full Charge')
    await press('Go')
    const seats = Object.entries(mine().fight!.who), at = (her: string) => seats.find(([, id]) => id === her)![0]
    expect(mine().fight).toMatchObject({ operation, terms: { carried: { [at('a2')]: { broken: ['core'] } } } })
  }, 60_000)
  it('plays the game’s last fight on a board of its own, an Operation, and not as a win nobody fought (#323)', async () => {
    // The Hush's sortie is flown first (docs/bridge.md, "The later acts' sorties"); gone down anyway, the board is next.
    await open('story/finale-2/objective', 'a1')
    expect(document.querySelectorAll('.rg-seat').length).toBeGreaterThan(0)
    here.state = { ...(here.state as RpgState), approach: { below: 'hush-arclight', approach: ANYWAY } }
    await open('story/finale-2/objective', 'a1')
    expect(document.body.textContent).toContain('The Queen')
    expect(document.body.textContent).not.toContain('Hold them off')
    await press('Go')
    expect(mine().fight).toMatchObject({ encounter: 'hush-arclight', operation: 'story/finale-2' })
  }, 60_000)
  it('meets a board many parties fight its own way: by the system, and by which of its sister pair it is (docs/rpg/definition.md §6)', async () => {
    const twist = async (address: string, her: string) => { here.state = rpg.start(world); await open(address, her); await press('Go'); return mine().fight!.terms?.twist }
    expect(await twist('party/1/strike/road', 'a1')).toEqual({ system: 'nacre' })
    expect(await twist('party/2/strike/road', 'b1')).toEqual({ system: 'nacre', second: true })
    expect(await twist('pair/1/crossing/road', 'a1')).toEqual({ system: 'nacre' })
    expect(await twist('home/nacre/capital/road', 'a1')).toBeUndefined()
  }, 60_000)
  it('picks how hard it is at the briefing, and the fight is on it (RG21)', async () => {
    await open('party/1/strike/road', 'a1')
    await press('Story')
    await open('party/1/strike/road', 'a1')
    expect(mine().difficulty).toBe('story')
    await press('Go')
    expect(mine().fight!.terms).toMatchObject({ difficulty: 'story' })
  }, 60_000)
  it('opens the Hangar from the briefing, and what’s built there goes in', async () => {
    await open('party/1/strike/road', 'a1')
    await press('Hangar')
    expect(document.querySelector('.rg-hangar')).not.toBeNull()
    await act(async () => { (document.querySelector('.rg-choices button:not([aria-pressed="true"]):not(:disabled)') as HTMLButtonElement).click() })
    await press('Go')
    await press('Go')
    expect(Object.keys(mine().fight!.kit)).toHaveLength(1)
  })
  it('keeps the briefing’s seats, landing and rigs through a close, and the rig she went out in for next time (docs/rpg/definition.md §3)', async () => {
    await open('party/1/strike/road', 'a1')
    await seat(0); await seat(1)
    await press('From the left')
    await press('Hangar')
    await act(async () => { (document.querySelector('.rg-choices button:not([aria-pressed="true"]):not(:disabled)') as HTMLButtonElement).click() })
    const kit = mine().briefing!.kit!
    expect([mine().briefing!.party.slice(0, 2), mine().briefing!.landing, Object.keys(kit).length]).toEqual([['a2', 'a1'], 1, 1])
    // Closed, and opened again: the same briefing, and in they go on it.
    await open('party/1/strike/road', 'a1')
    expect(document.querySelector('.rg-hangar')).toBeNull()
    await press('Go')
    expect(mine().fight).toMatchObject({ encounter: 'the-sweep', who: { her: 'a2', blade: 'a1' }, terms: { landing: 1 }, kit })
    expect(mine().briefing).toBeUndefined()
    const [seatOf] = Object.keys(kit), her = mine().fight!.who[seatOf!]!
    expect(mine().rigs![her]).toMatchObject(kit[seatOf!]!)
  }, 60_000)
  it('plays a pair’s fight on two linked boards: the first five, then the second on the board they left', async () => {
    // The crossing's covered first (`warships.test.ts` flies it): her guns broken, so it got through.
    const crew = { helm: 'launcher', guns: 'thruster', shields: 'deck', engineering: 'bulwark' } as const
    let up = rpg.apply(here.state as RpgState, { type: 'rpg/embark', picket: 'crossing', who: { helm: 'b1', guns: 'b2', shields: 'b3', engineering: 'b4' }, crew }, world).state
    for (const orders of read('reroute+close+raise:bow / close+raise:starboard+fire:guns+fire:guns / turn:port+fire:tail+fire:tail')) up = rpg.apply(up, { type: 'rpg/sail', orders }, world).state
    here.state = rpg.apply(up, { type: 'rpg/land' }, world).state
    await open('pair/1/crossing/objective', 'a1')
    expect(document.body.textContent).toContain('The first five')
    await press('Go')
    await open('pair/1/crossing/objective', 'a1')
    expect(mine().fight).toMatchObject({ encounter: 'the-gate', who: { her: 'a1' } })
    let f = reopen(shown().fight)
    while (!f.state.over) { const turn = careful(1, 0)(f.state); shown().keep.turn(turn); f = playTurn(f, turn).fight }
    await open('pair/1/crossing/objective', 'a1')
    await act(async () => { shown().onDone({} as BattleReport) })
    expect(done).toEqual([])
    await open('pair/1/crossing/objective', 'a1')
    expect(document.body.textContent).toContain('The second five')
    expect(document.querySelector('.rg-left')).not.toBeNull()
    await press('Go')
    expect(mine().fight).toMatchObject({ encounter: 'the-far-side', who: { her: 'b1' }, terms: { before: { won: f.state.over!.won } } })
  }, 60_000)
})
