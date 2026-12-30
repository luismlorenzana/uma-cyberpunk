import { hasPlayed, partyPiece, refuse, type Library, type Module, type StoryState } from '@luismlorenzana/uma-engine'
import { calendarOf, dateOf, portOn, type LifeState } from '@luismlorenzana/uma-life'
import { exchangeAllowed, type Exchange } from './watch'
import { affords, BUY, type BridgeFit, type Economy } from './economy'

export const fittings = ['garden', 'gym', 'observation'] as const
export type Fitting = typeof fittings[number]
export interface Ship { rooms: Fitting[]; ready: boolean; exchange?: Exchange; /** What's been fitted on the bridge, bought (docs/ship.md, "The ship's stores"). */ fits?: BridgeFit[] }
export type Order = { type: 'ship/fit'; room: Fitting } | { type: 'ship/ready' } | { type: 'ship/exchange'; exchange: Exchange } | { type: 'ship/upgrade'; fit: BridgeFit }
export const bridgeFits: readonly BridgeFit[] = ['plating', 'armour', 'condenser']

export const empty: Ship = { rooms: [], ready: false }

/** A pair can arrive in either order. Life's individual flags alone also fire on a private scene. */
export function passengers(life: LifeState, boarded: ReadonlySet<number>, systems: readonly System[]) {
  const parties = new Set(systems.flatMap(s => s.parties.filter(p => boarded.has(p.pair)).map(p => p.number)))
  return Object.keys(life.cast).filter(id => {
    const party = life.cast[id]?.party
    return party !== undefined && parties.has(party)
  })
}

export const ship: Module<Ship, Order> = {
  id: 'ship', version: 1,
  start: () => empty,
  // The boat stands down at the day's end: it's readied for a landing, not for good (docs/ship.md).
  hear: (state, event) => (event.type === 'life/day' && state.ready ? { ...state, ready: false } : state),
  apply(state, order, world) {
    if (order.type === 'ship/exchange') {
      const life = world.read<LifeState>('life')
      if (!life || !exchangeAllowed(life, order.exchange, state.exchange)) return refuse('That swap isn’t open.')
      return { state: { ...state, exchange: order.exchange } }
    }
    if (order.type === 'ship/ready') return { state: { ...state, ready: true } }
    // What the ship buys is paid from its stores: the economy hears what it cost (`ship/bought`).
    const stock = world.read<Economy>('stores')
    if (order.type === 'ship/upgrade') {
      if (!bridgeFits.includes(order.fit)) return refuse('No such fit.')
      if (state.fits?.includes(order.fit)) return { state }
      if (!affords(stock, BUY[order.fit])) return refuse('There isn’t enough in the stores.')
      return { state: { ...state, fits: [...state.fits ?? [], order.fit] }, events: [{ type: 'ship/bought', amounts: BUY[order.fit] }] }
    }
    if (order.type !== 'ship/fit' || !fittings.includes(order.room)) return refuse('No such room.')
    if (state.rooms.includes(order.room)) return { state }
    const story = world.read<StoryState>('story')
    if (state.rooms.length >= arrivals(story).size) return refuse('Wait for another pair.')
    if (!affords(stock, BUY.room)) return refuse('There aren’t the credits.')
    return { state: { ...state, rooms: [...state.rooms, order.room] }, events: [{ type: 'ship/bought', amounts: BUY.room }] }
  },
}

// Pack chapter ids and their final steps, from the campaign table in the pieces spec.
export function arrivals(story?: StoryState) {
  const pairs = new Set<number>()
  for (const { scene } of story?.played ?? []) {
    const match = /^pair\/(\d+)\/boarding(?:\/scene)?$/.exec(scene)
    if (match) pairs.add(Number(match[1]))
  }
  return pairs
}

export interface System {
  id: string
  name: string
  parties: { number: number; pair: number }[]
  last?: string
}

export async function chart(library: Library) {
  const systems = new Map<string, System>()
  const parties = await Promise.all(Array.from({ length: 40 }, async (_, i) =>
    (await library.find(partyPiece(i + 1), 'party'))?.data))
  for (const party of parties) {
    if (!party?.home || !party.pair) continue
    const system: System = systems.get(party.home) ?? { id: party.home, name: '', parties: [] }
    system.parties.push({ number: party.number, pair: party.pair })
    systems.set(party.home, system)
  }
  return Promise.all([...systems.values()].map(async system => {
    const [place, chapter] = await Promise.all([library.place(system.id), library.find(`home/${system.id}/capital`, 'chapter')])
    const last = chapter?.data.steps.at(-1)?.scene
    return { ...system, name: place?.name ?? '', ...(last && { last }) }
  }))
}

export function canLand(life: LifeState, ship: Ship, free: boolean) {
  return ship.ready && free && life.part === 'second' && !!portOn('cyberpunk', life.day)
}

export const freed = (system: System, story?: StoryState) =>
  hasPlayed(story, `home/${system.id}/capital`) || !!system.last && hasPlayed(story, system.last)

/** The older calendar gives only the two dates. Rotate them through liberated systems until it names the ports. */
export function destinationOf(systems: readonly System[], life: LifeState, story?: StoryState) {
  const port = portOn('cyberpunk', life.day)
  if (!port || life.part !== 'second') return
  const open = systems.filter(s => freed(s, story))
  if (calendarOf('cyberpunk').ports) return open.find(s => s.name === port || s.id === port)
  const { week, weekday } = dateOf('cyberpunk', life.day)
  return open[((week - 1) * 2 + Number(weekday === 5)) % open.length]
}
