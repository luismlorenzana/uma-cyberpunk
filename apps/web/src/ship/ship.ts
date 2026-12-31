import { hasPlayed, partyPiece, refuse, type Library, type Module, type StoryState } from '@luismlorenzana/uma-engine'
import { calendarOf, dateOf, portOn, type LifeState } from '@luismlorenzana/uma-life'
import { exchangeAllowed, POST_ROOMS, postOf, resting, type Exchange, type PostRoom, type Posts } from './watch'
import { affords, awayOf, BUY, refitCost, REFIT_OPENS, type BridgeFit, type Economy } from './economy'
import { isResident } from './people'
import { capitalsFreed } from './freed'

export const fittings = ['garden', 'gym', 'observation'] as const
export type Fitting = typeof fittings[number]
export interface Ship {
  rooms: Fitting[]; ready: boolean; exchange?: Exchange
  /** What's been fitted on the bridge, bought (docs/ship.md, "The ship's stores"). */ fits?: BridgeFit[]
  /** A bought fit refitted a Mark further, 2 or 3 (#386); a fit not here is at Mark 1. */ marks?: Partial<Record<BridgeFit, 2 | 3>>
  /** Who's posted to each working room, and since when (docs/ship.md, "Posting the crew"). */ posts?: Posts
  /** The pairs the Steward has welcomed aboard (docs/ship.md, "The people aboard"). A save from before has none, and hears none late. */ welcomed?: number[]
}
export type Order = { type: 'ship/fit'; room: Fitting } | { type: 'ship/ready' } | { type: 'ship/exchange'; exchange: Exchange } | { type: 'ship/upgrade'; fit: BridgeFit } | { type: 'ship/refit'; fit: BridgeFit } | { type: 'ship/post'; room: PostRoom; id: string | null } | { type: 'ship/welcome'; pairs: number[] }
export const bridgeFits: readonly BridgeFit[] = ['plating', 'armour', 'condenser']

export const empty: Ship = { rooms: [], ready: false, welcomed: [] }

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
      if (!life || !exchangeAllowed(life, order.exchange, state.exchange, state.posts)) return refuse('That swap isn’t open.')
      return { state: { ...state, exchange: order.exchange } }
    }
    if (order.type === 'ship/ready') return { state: { ...state, ready: true } }
    if (order.type === 'ship/welcome') return { state: { ...state, welcomed: [...new Set([...state.welcomed ?? [], ...order.pairs])].sort((a, b) => a - b) } }
    if (order.type === 'ship/post') return post(state, order, world.read<LifeState>('life'), world.read<StoryState>('story'), world.read<Economy>('stores'))
    // What the ship buys is paid from its stores: the economy hears what it cost (`ship/bought`).
    const stock = world.read<Economy>('stores')
    if (order.type === 'ship/upgrade') {
      if (!bridgeFits.includes(order.fit)) return refuse('No such fit.')
      if (state.fits?.includes(order.fit)) return { state }
      if (!affords(stock, BUY[order.fit])) return refuse('There isn’t enough in the stores.')
      return { state: { ...state, fits: [...state.fits ?? [], order.fit] }, events: [{ type: 'ship/bought', amounts: BUY[order.fit] }] }
    }
    // A fit a Mark further: the second capital freed opens Mark 2, the fourth Mark 3, each at its price and half as much more (#386).
    if (order.type === 'ship/refit') {
      if (!state.fits?.includes(order.fit)) return refuse('Fit it first.')
      const next = ((state.marks?.[order.fit] ?? 1) + 1) as 2 | 3 | 4
      if (next > 3) return refuse('That’s as far as it goes.')
      if (freedCount(world.read<StoryState>('story')) < REFIT_OPENS[next as 2 | 3]) return refuse(next === 2 ? 'Mark 2 waits for the second capital.' : 'Mark 3 waits for the fourth capital.')
      const cost = refitCost(order.fit)
      if (!affords(stock, cost)) return refuse('There isn’t enough in the stores.')
      return { state: { ...state, marks: { ...state.marks, [order.fit]: next as 2 | 3 } }, events: [{ type: 'ship/bought', amounts: cost }] }
    }
    if (order.type !== 'ship/fit' || !fittings.includes(order.room)) return refuse('No such room.')
    if (state.rooms.includes(order.room)) return { state }
    const story = world.read<StoryState>('story')
    if (state.rooms.length >= arrivals(story).size) return refuse('Wait for another pair.')
    if (!affords(stock, BUY.room)) return refuse('There aren’t the credits.')
    return { state: { ...state, rooms: [...state.rooms, order.room] }, events: [{ type: 'ship/bought', amounts: BUY.room }] }
  },
}

/** The capitals freed, by their chapters played: the med bay comes with the second (docs/ship.md, "The rooms"). */
/** How many capitals have been freed: what opens the med bay and each Mark of a refit (#386). */
export const freedCount = (story?: StoryState) => capitalsFreed(story).size
/** Whether a working room's aboard: the garden and the lookout once fitted, the med bay once sent, the workshop always (the launch bay's
 * bench until the freed one comes). */
export const postable = (ship: Ship, story: StoryState | undefined, room: PostRoom) =>
  room === 'workshop' || (room === 'med-bay' ? freedCount(story) >= 2 : ship.rooms.includes(room))

function post(state: Ship, order: Extract<Order, { type: 'ship/post' }>, life: LifeState | undefined, story: StoryState | undefined, stock: Economy | undefined) {
  if (!POST_ROOMS.includes(order.room) || !postable(state, story, order.room)) return refuse('That room isn’t aboard yet.')
  const posts: Posts = { ...state.posts }
  if (order.id === null) { delete posts[order.room]; return { state: { ...state, posts } } }
  // The residents are posted like the crew, and never fly or go down (docs/ship.md, "The people aboard").
  const resident = isResident(order.id)
  if (!resident && !life?.bonds[order.id]?.aboard) return refuse('Only the crew aboard and the residents can be posted.')
  if (!resident && awayOf(stock).includes(order.id)) return refuse('She’s out on a cutter.')
  if (!life) return refuse('Only the crew aboard and the residents can be posted.')
  const held = postOf(state, order.id)
  if (held?.[0] === order.room) return { state }
  // A tired one rests: she can't be moved to another post on her day off.
  if (held && resting(held[1], life.day)) return refuse('She’s resting today.')
  if (held) delete posts[held[0]]
  posts[order.room] = { id: order.id, since: life.day }
  return { state: { ...state, posts } }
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

const charts = new WeakMap<Library, Promise<System[]>>()
let charted: readonly System[] = []
/** The five systems, read from the pack once a library. The deck reads them before anything can be done aboard, and the roster's rules,
 * which can't wait for the pack, use the ones read last (`shoreLeave`). */
export function systemsOf(library: Library) {
  if (!charts.has(library)) charts.set(library, chart(library).then((systems) => { charted = systems; return systems }))
  return charts.get(library)!
}

/** Shore leave today (docs/life.md, "Watches and ports"): a port day's second watch with a freed capital to put in at. */
export const shoreLeave = (life: LifeState, story?: StoryState, systems: readonly System[] = charted) => !!destinationOf(systems, life, story)

export function canLand(life: LifeState, ship: Ship, free: boolean) {
  return ship.ready && free && life.part === 'second' && !!portOn('cyberpunk', life.day)
}

/** The system whose capital's chapter this scene ends, from the systems read last (`systemsOf`): its last step, or the chapter itself. */
export const capitalEnding = (scene: string, systems: readonly System[] = charted) => systems.find((s) => s.last === scene || `home/${s.id}/capital` === scene)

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
