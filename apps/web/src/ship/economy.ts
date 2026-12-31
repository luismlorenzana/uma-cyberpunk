// The ship's stores (docs/ship.md, "The ship's stores"): credits, parts and the galley's stores, on uma-life's shared stores engine
// (uma-platform #463) and the upkeep research (`docs/ecosystem/place.md` there). Each has a bond use and a fight use; they settle at the
// day's end on a standing order; a shortfall weakens a sortie a step at a time and never ends anything; nothing moves in real time.
import { MISSIONS, sortieAt, type Fit } from '@cyber/rules/battle'
import { refuse, type BattleReport, type Module } from '@luismlorenzana/uma-engine'
import { ledger, ready, stores, type Amounts, type StoresCommand, type StoresConfig, type StoresState } from '@luismlorenzana/uma-life'
import { POST_ROOMS, working, type PostRoom, type Posts } from './watch'

/** Planetary gathering (docs/ship.md, "Gathering"): what a freed world's three hotspots give a day to their cap, and what each world
 * has the most of, where an extractor fills half as fast again. */
export const HOTSPOTS = { salvage: { daily: { parts: 1 }, cap: { parts: 5 } }, crops: { daily: { galley: 1 }, cap: { galley: 5 } }, trade: { daily: { credits: 1 }, cap: { credits: 5 } } } as const
export type Hotspot = keyof typeof HOTSPOTS
export const WORLDS = ['arclight', 'nacre', 'cindervale', 'far-meridian', 'virelai'] as const
const RICH: Readonly<Record<(typeof WORLDS)[number], Hotspot>> = { arclight: 'salvage', nacre: 'crops', cindervale: 'salvage', 'far-meridian': 'trade', virelai: 'crops' }
/** An extractor's cost, in parts: once, and it stays where it's set. */
export const EXTRACTOR = { parts: 6 } as const
/** A world rich in a hotspot gives and holds this many times as much. */
export const RICHER = 2
const times = (a: Amounts, k: number): Amounts => Object.fromEntries(Object.entries(a).map(([id, n]) => [id, Math.round(n * k)]))
/** Each hotspot on each freed world, as a source the stores engine builds up: `nacre:crops`. */
export const sourceOf = (world: string, kind: Hotspot) => `${world}:${kind}`
const SOURCES = Object.fromEntries(WORLDS.flatMap((w) => (Object.keys(HOTSPOTS) as Hotspot[]).map((k) => [sourceOf(w, k), { daily: times(HOTSPOTS[k].daily, RICH[w] === k ? RICHER : 1), cap: times(HOTSPOTS[k].cap, RICH[w] === k ? RICHER : 1) }])))
/** What each world's hotspots are, richest first, once it's surveyed. */
export const hotspotsOf = (world: string): { kind: Hotspot; daily: Amounts; cap: Amounts }[] => (Object.keys(HOTSPOTS) as Hotspot[]).map((kind) => ({ kind, ...SOURCES[sourceOf(world, kind)]! })).sort((a, b) => Number(RICH[world as keyof typeof RICH] === b.kind) - Number(RICH[world as keyof typeof RICH] === a.kind))

// The ship's own news, for the stores to hear: what it bought, and what a kept part fetched at port.
declare module '@luismlorenzana/uma-engine' {
  interface GameEvents { 'ship/bought': { amounts: Amounts }; 'stores/earned': { amounts: Amounts } }
}

export const STORES = {
  // The credits' strongbox holds 300 (docs/ship.md, "The pace"): more than the dearest thing to buy three times over, so it never stands
  // in the way of buying, and the gathering can't make a hoard of them.
  stores: { credits: { start: 60, cap: 300 }, parts: { start: 8, cap: 40 }, galley: { start: 14, cap: 28 }, power: { start: 6, cap: 12 } },
  // The crew eat aboard every day: two of the galley's stores a day, or one on half rations, when the first round of a sortie has a Power
  // less (`lean`).
  orders: { standard: { galley: -2 }, lean: { galley: -1 } },
  // A cutter run (docs/ship.md, "The cutters"): one of the crew takes a cutter out to salvage what the fights left, back after three days
  // or one fight, whichever comes first, never failing. And the haul (docs/ship.md, "Gathering"): a cutter sent for what the extractors
  // have built up, back after two days or one Operation's board (its other fights don't count). Only a haul brings that home.
  runs: { cutter: { days: 3, fights: 1, brings: { parts: 4, credits: 6 } }, haul: { days: 2, fights: 1, brings: {} } },
  sources: SOURCES,
} as const satisfies StoresConfig
/** The ship's cutters: as many runs as can be out at once. */
export const CUTTERS = 2

/** What a won fight pays, by how big it was (its Morale cost: a short one's 10, a standard 15, an Operation's 25), and a sortie landed. */
export const PAY = { short: { credits: 4, parts: 1 }, standard: { credits: 8, parts: 2 }, operation: { credits: 16, parts: 3 }, sortie: { credits: 4, parts: 1 } } as const
/** The parts a sortie takes to mend after it, landed or not, and an Operation's board: the ship carries the five down and back.
 * Whatever the parts can't pay is wear, mended at the day's end when they can. */
export const WEAR = 2
export const OPERATION_WEAR = 3
/** At port, a unit of the galley's stores costs this, and a kept part sells for this or breaks down for that many parts; a cell of the
 * Reactor's Power costs this. */
export const PRICE = { galley: 3, sell: 10, scrap: 3, part: 5, power: 2 } as const

/** What the ship can buy (docs/ship.md): a room fitted as each pair arrives, and three fits for the bridge. */
export const BUY = {
  room: { credits: 40 },
  plating: { credits: 60, parts: 8 }, armour: { credits: 60, parts: 8 }, condenser: { credits: 80, parts: 10 },
} as const satisfies Readonly<Record<string, Amounts>>
export type BridgeFit = 'plating' | 'armour' | 'condenser'

export interface Economy extends StoresState {
  /** Points of wear the parts haven't mended: each takes 4 off the hull at the start of a sortie. */
  worn?: number
  /** The freed worlds surveyed for their hotspots. */
  surveyed?: string[]
  /** The rooms the last day's end couldn't power: dark today, giving nothing (docs/ship.md, "Rooms that need a hand"). */
  dark?: PostRoom[]
}
export type EconomyCommand = StoresCommand | { type: 'economy/stock'; amount: number } | { type: 'economy/parts'; amount: number } | { type: 'economy/power'; amount: number } | { type: 'economy/survey'; world: string } | { type: 'economy/extract'; world: string; kind: Hotspot }
/** Who's out on a cutter. */
export const awayOf = (state: Economy | undefined): string[] => state?.away?.flatMap((a) => a.who) ?? []

const base = stores(STORES)
// Every store the save has, and any the amounts name: a save from before the Reactor's Power gains it the first time it moves.
const put = (have: Readonly<Record<string, number>>, amounts: Amounts) => Object.fromEntries([...new Set([...Object.keys(have), ...Object.keys(amounts)])].map((id) => {
  const cap = (STORES.stores as Readonly<Record<string, { cap?: number }>>)[id]?.cap
  return [id, Math.max(0, Math.min(cap ?? Infinity, (have[id] ?? 0) + (amounts[id] ?? 0)))]
}))
/** The Reactor's Power in the store: a save from before it starts where a new game does. */
export const powerOf = (state: Economy | undefined) => state?.have.power ?? STORES.stores.power.start
/** What a won fight pays, by its board. */
export function payOf(report: Pick<BattleReport, 'encounter' | 'won'>): Amounts {
  if (!report.won) return {}
  if (sortieAt(report.encounter)) return PAY.sortie
  const bar = MISSIONS[report.encounter]?.bar ?? 0
  return bar >= 25 ? PAY.operation : bar >= 15 ? PAY.standard : bar > 0 ? PAY.short : {}
}

export const economy: Module<Economy, EconomyCommand> = {
  ...base,
  apply(state, command, world) {
    // At port: so much of the galley's stores, for credits, as far as it holds.
    if (command.type === 'economy/stock') {
      // As much as it holds and the credits cover.
      const room = STORES.stores.galley.cap - (state.have.galley ?? 0), n = Math.min(command.amount, room, Math.floor((state.have.credits ?? 0) / PRICE.galley))
      if (room <= 0) return refuse('The galley’s full.')
      if (n <= 0) return refuse('There aren’t the credits.')
      return { state: { ...state, have: put(state.have, { credits: -n * PRICE.galley, galley: n }) } }
    }
    // At port, parts too, as far as the hold takes them and the credits cover.
    if (command.type === 'economy/parts') {
      const room = STORES.stores.parts.cap - (state.have.parts ?? 0), n = Math.min(command.amount, room, Math.floor((state.have.credits ?? 0) / PRICE.part))
      if (room <= 0) return refuse('The hold’s full.')
      if (n <= 0) return refuse('There aren’t the credits.')
      return { state: { ...state, have: put(state.have, { credits: -n * PRICE.part, parts: n }) } }
    }
    // At port, cells of the Reactor's Power, as far as the store holds them and the credits cover (docs/ship.md, "Rooms that need a hand").
    if (command.type === 'economy/power') {
      const room = STORES.stores.power.cap - powerOf(state), n = Math.min(command.amount, room, Math.floor((state.have.credits ?? 0) / PRICE.power))
      if (room <= 0) return refuse('The Power’s full.')
      if (n <= 0) return refuse('There aren’t the credits.')
      return { state: { ...state, have: put({ power: powerOf(state), ...state.have }, { credits: -n * PRICE.power, power: n }) } }
    }
    // Gathering (docs/ship.md, "Gathering"): survey a freed world, then set its one extractor; a haul brings home what it's built up.
    if (command.type === 'economy/survey') {
      if (!WORLDS.includes(command.world as (typeof WORLDS)[number])) return refuse('There’s no such world.')
      return { state: { ...state, surveyed: [...new Set([...state.surveyed ?? [], command.world])] } }
    }
    if (command.type === 'economy/extract') {
      if (!state.surveyed?.includes(command.world)) return refuse('Survey it first.')
      if (Object.keys(state.open).some((id) => id.startsWith(`${command.world}:`))) return refuse('That world has its extractor.')
      if ((state.have.parts ?? 0) < EXTRACTOR.parts) return refuse('There aren’t the parts.')
      return { state: { ...state, have: put(state.have, { parts: -EXTRACTOR.parts }), open: { ...state.open, [sourceOf(command.world, command.kind)]: {} } } }
    }
    if (command.type === 'stores/gather') {
      const { amounts, back } = ready(state, STORES), hauled = back.some((a) => a.run === 'haul')
      const fromRuns = back.reduce<Record<string, number>>((all, a) => { for (const [id, n] of Object.entries(STORES.runs[a.run as keyof typeof STORES.runs].brings as Amounts)) all[id] = (all[id] ?? 0) + n; return all }, {})
      const take = hauled ? amounts : fromRuns
      if (!back.length) return refuse(Object.values(amounts).some((n) => n > 0) ? 'Send a cutter for the haul.' : 'Nothing’s ready yet.')
      return { state: { ...state, have: put(state.have, take), open: hauled ? Object.fromEntries(Object.keys(state.open).map((id) => [id, {}])) : state.open, away: state.away.filter((a) => !back.includes(a)) } }
    }
    // A cutter each, one of the crew in it, and only as many out as the ship has.
    if (command.type === 'stores/send') {
      if (command.who.length !== 1) return refuse('One of the crew takes each cutter.')
      if (state.away.length >= CUTTERS) return refuse('Both cutters are out.')
    }
    return base.apply(state, command, world)
  },
  hear(state, event, world) {
    let next: Economy = base.hear!(state, event, world) as Economy
    if (event.type === 'battle/done') {
      const report = (event as { report: BattleReport }).report, pay = payOf(report)
      next = { ...next, have: put(next.have, pay) }
      // A sortie wears the ship, and so does an Operation's board: the parts mend it, and whatever they can't is wear until they can.
      const operation = (MISSIONS[report.encounter]?.bar ?? 0) >= 25, wear = sortieAt(report.encounter) ? WEAR : operation ? OPERATION_WEAR : 0
      // A haul counts only an Operation's board as its fight.
      if (!operation) next = { ...next, away: next.away.map((a) => (a.run === 'haul' ? { ...a, fights: Math.max(0, a.fights - 1) } : a)) }
      if (wear) {
        const paid = Math.min(wear, next.have.parts ?? 0)
        next = { ...next, have: put(next.have, { parts: -paid }), ...(wear - paid > 0 && { worn: (next.worn ?? 0) + wear - paid }) }
      }
    }
    if (event.type === 'stores/earned') next = { ...next, have: put(next.have, event.amounts) }
    if (event.type === 'rpg/parted') next = { ...next, have: put(next.have, event.how === 'sell' ? { credits: PRICE.sell } : { parts: PRICE.scrap }) }
    if (event.type === 'ship/bought') next = { ...next, have: put(next.have, Object.fromEntries(Object.entries(event.amounts).map(([id, n]) => [id, -n]))) }
    // The day's end: what the posted crew did that day (docs/ship.md, "Posting the crew"), then the Reactor's Power made and drawn for the
    // day ahead (docs/ship.md, "Rooms that need a hand"), then the wear the parts can mend.
    if (event.type === 'life/day') {
      const posts = world.read<{ posts?: Posts }>('ship')?.posts, day = (event as { day: number }).day
      next = powered(postedWork(next, posts, day - 1), posts, day)
    }
    // The day's end mends what wear it can from the parts.
    if (event.type === 'life/day' && next.worn) {
      const mend = Math.min(next.worn, next.have.parts ?? 0), { worn: _, ...rest } = next
      next = { ...rest, have: put(next.have, { parts: -mend }), ...(next.worn - mend > 0 && { worn: next.worn - mend }) }
    }
    return next
  },
}

/** What a working room gives at the day's end, with somebody at her post there that day. */
export const POSTED = { garden: { galley: 1 }, workshop: { parts: 1 }, mend: 1, sooner: 1 } as const

/** The Reactor's Power (docs/ship.md, "Rooms that need a hand"): what the ship's drive makes every day's end, what the freed Reactor makes
 * besides on a day it was active, and what every room with a hand at her post draws for the day ahead. */
export const POWER = { drive: 4, reactor: 3, draw: 1 } as const
/** Who the day's end powers first when there isn't enough for every room: the Reactor, which makes it; then the rooms that arm a fight,
 * in the order they're freed; then the rooms that fill the stores, which the market and the extractors fill as well. */
export const POWER_ORDER: readonly PostRoom[] = ['reactor', 'battery', 'med-bay', 'flight-deck', 'workshop', 'garden', 'observation']
/** A room with a hand at her post that day: posted, on one of her three days, and not away on a cutter. */
export const staffed = (posts: Posts | undefined, room: PostRoom, day: number, away: readonly string[]) => { const p = posts?.[room]; return !!p && working(p, day) && !away.includes(p.id) }
/** The rooms active that day (A1, A2): with a hand at her post, and not dark. Only these give what they give. */
export const activeRooms = (posts: Posts | undefined, state: Economy | undefined, day: number): PostRoom[] => {
  const away = awayOf(state), dark = state?.dark ?? []
  return POST_ROOMS.filter((r) => staffed(posts, r, day, away) && !dark.includes(r))
}
/** The day's end, as `day` begins: the drive's Power and the Reactor's, if it was active the day that ended; then each room with a hand
 * for the day ahead draws one, in `POWER_ORDER`, and whichever the Power can't cover is dark until a day's end can. */
function powered(state: Economy, posts: Posts | undefined, day: number): Economy {
  const made = POWER.drive + (activeRooms(posts, state, day - 1).includes('reactor') ? POWER.reactor : 0)
  let power = Math.min(STORES.stores.power.cap, powerOf(state) + made)
  const away = awayOf(state), dark: PostRoom[] = []
  for (const room of POWER_ORDER) {
    if (!staffed(posts, room, day, away)) continue
    if (power >= POWER.draw) power -= POWER.draw
    else dark.push(room)
  }
  const { dark: _, ...rest } = state
  return { ...rest, have: { ...state.have, power }, ...(dark.length && { dark }) }
}

function postedWork(state: Economy, posts: Posts | undefined, day: number): Economy {
  // Somebody out on a cutter isn't at her post; a resident never goes, so a room she holds keeps working. A dark room gives nothing.
  const lit = activeRooms(posts, state, day), on = (room: PostRoom) => lit.includes(room)
  let next = state
  if (on('garden')) next = { ...next, have: put(next.have, POSTED.garden) }
  if (on('workshop')) next = { ...next, have: put(next.have, POSTED.workshop) }
  if (on('med-bay') && next.worn) { const { worn, ...rest } = next; next = { ...rest, ...(worn - POSTED.mend > 0 && { worn: worn - POSTED.mend }) } }
  // The lookout watches the lanes: the cutter out longest comes back a day sooner.
  if (on('observation') && next.away.length) next = { ...next, away: next.away.map((a, i) => (i === 0 ? { ...a, days: a.days + POSTED.sooner } : a)) }
  return next
}

/** The ledger before a big fight (docs/ship.md, "The ledger"): before a capital's sortie and the crossing, what's kept up and what's
 * missing. Parts for the sortie's mending and the board's, two days of the galley on full rations, and no wear. */
export const LEDGER_NEEDS = { parts: WEAR + OPERATION_WEAR, galley: 4 } as const
/** A row of the ledger. Power's counts the rooms: those lit today (`have`) against those with a hand at her post (`need`), and names the
 * dark ones. */
export interface LedgerRow { store: 'parts' | 'galley' | 'wear' | 'power'; have: number; need: number; ok: boolean; dark?: PostRoom[] }
export function ledgerOf(state: Economy | undefined, posts?: Posts, day = 0): { rows: LedgerRow[]; ok: boolean } {
  const kept = ledger(state ?? { have: {} } as Economy, LEDGER_NEEDS), worn = state?.worn ?? 0
  const manned = POST_ROOMS.filter((r) => staffed(posts, r, day, awayOf(state))), lit = activeRooms(posts, state, day), dark = manned.filter((r) => !lit.includes(r))
  const rows: LedgerRow[] = [...kept.rows.map((r) => ({ ...r, store: r.store as 'parts' | 'galley' })), { store: 'wear', have: worn, need: 0, ok: !worn },
    { store: 'power', have: lit.length, need: manned.length, ok: !dark.length, ...(dark.length && { dark }) }]
  return { rows, ok: rows.every((r) => r.ok) }
}

/** What the ship brings to a sortie, for the bridge (`Fit`): the fits bought, a point of wear for each unmended, and half rations when the
 * galley's on them or has run short. */
export function aboard(fits: readonly BridgeFit[], state: Economy | undefined): Fit[] {
  const short = (state?.short.galley ?? 0) > 0 || state?.order === 'lean'
  return [...fits, ...Array.from({ length: Math.min(4, state?.worn ?? 0) }, () => 'worn' as const), ...(short ? ['lean' as const] : [])]
}
/** Can it be bought now. */
export const affords = (state: Economy | undefined, cost: Amounts) => Object.entries(cost).every(([id, n]) => (state?.have[id] ?? 0) >= n)
/** What the ship brings, in a line for the crew's briefing: the fits, any wear, half rations. */
export function readiness(brings: readonly string[]): string {
  const fits = (['plating', 'armour', 'condenser'] as const).filter((f) => brings.includes(f)).map((f) => ({ plating: 'Plating', armour: 'Armour', condenser: 'A condenser' })[f])
  const worn = brings.filter((b) => b === 'worn').length
  return [fits.length ? fits.join(', ') : '', worn ? `${worn === 1 ? 'A point' : `${worn} points`} of wear: the hull starts ${worn * 4} lower` : '', brings.includes('lean') ? 'Half rations: a Power less in the first round' : ''].filter(Boolean).join(' · ')
}
