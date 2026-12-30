// The ship's stores (docs/ship.md, "The ship's stores"): credits, parts and the galley's stores, on uma-life's shared stores engine
// (uma-platform #463) and the upkeep research (`docs/ecosystem/place.md` there). Each has a bond use and a fight use; they settle at the
// day's end on a standing order; a shortfall weakens a sortie a step at a time and never ends anything; nothing moves in real time.
import { MISSIONS, PICKETS, type Fit } from '@cyber/rules/battle'
import { refuse, type BattleReport, type Module } from '@luismlorenzana/uma-engine'
import { stores, type Amounts, type StoresCommand, type StoresConfig, type StoresState } from '@luismlorenzana/uma-life'

// The ship's own news, for the stores to hear: what it bought, and what a kept part fetched at port.
declare module '@luismlorenzana/uma-engine' {
  interface GameEvents { 'ship/bought': { amounts: Amounts }; 'stores/earned': { amounts: Amounts } }
}

export const STORES = {
  stores: { credits: { start: 60 }, parts: { start: 8, cap: 40 }, galley: { start: 14, cap: 28 } },
  // The crew eat aboard every day: two of the galley's stores a day, or one on half rations, when the first round of a sortie has a Power
  // less (`lean`).
  orders: { standard: { galley: -2 }, lean: { galley: -1 } },
  // A cutter run (docs/ship.md, "The cutters"): one of the crew takes a cutter out to salvage what the fights left, back after three days
  // or one fight, whichever comes first, never failing. The gathering's runs to a freed world's extractors are #332's.
  runs: { cutter: { days: 3, fights: 1, brings: { parts: 4, credits: 6 } } },
} as const satisfies StoresConfig
/** The ship's cutters: as many runs as can be out at once. */
export const CUTTERS = 2

/** What a won fight pays, by how big it was (its Morale cost: a short one's 10, a standard 15, an Operation's 25), and a sortie landed. */
export const PAY = { short: { credits: 6, parts: 1 }, standard: { credits: 12, parts: 2 }, operation: { credits: 24, parts: 3 }, sortie: { credits: 6, parts: 1 } } as const
/** The parts a sortie takes to mend after it, landed or not. Whatever the parts can't pay is wear, mended at the day's end when they can. */
export const WEAR = 2
/** At port, a unit of the galley's stores costs this, and a kept part sells for this or breaks down for that many parts. */
export const PRICE = { galley: 3, sell: 10, scrap: 3 } as const

/** What the ship can buy (docs/ship.md): a room fitted as each pair arrives, and three fits for the bridge. */
export const BUY = {
  room: { credits: 40 },
  plating: { credits: 60, parts: 8 }, armour: { credits: 60, parts: 8 }, condenser: { credits: 80, parts: 10 },
} as const satisfies Readonly<Record<string, Amounts>>
export type BridgeFit = 'plating' | 'armour' | 'condenser'

export interface Economy extends StoresState {
  /** Points of wear the parts haven't mended: each takes 4 off the hull at the start of a sortie. */
  worn?: number
}
export type EconomyCommand = StoresCommand | { type: 'economy/stock'; amount: number }
/** Who's out on a cutter. */
export const awayOf = (state: Economy | undefined): string[] => state?.away?.flatMap((a) => a.who) ?? []

const base = stores(STORES)
const put = (have: Readonly<Record<string, number>>, amounts: Amounts) => Object.fromEntries(Object.entries({ ...have }).map(([id, n]) => {
  const cap = (STORES.stores as Readonly<Record<string, { cap?: number }>>)[id]?.cap
  return [id, Math.max(0, Math.min(cap ?? Infinity, n + (amounts[id] ?? 0)))]
}))
/** What a won fight pays, by its board. */
export function payOf(report: Pick<BattleReport, 'encounter' | 'won'>): Amounts {
  if (!report.won) return {}
  if (PICKETS[report.encounter]) return PAY.sortie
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
      // A sortie wears the ship: the parts mend it, and whatever they can't is wear until they can.
      if (PICKETS[report.encounter]) {
        const paid = Math.min(WEAR, next.have.parts ?? 0)
        next = { ...next, have: put(next.have, { parts: -paid }), ...(WEAR - paid > 0 && { worn: (next.worn ?? 0) + WEAR - paid }) }
      }
    }
    if (event.type === 'stores/earned') next = { ...next, have: put(next.have, event.amounts) }
    if (event.type === 'rpg/parted') next = { ...next, have: put(next.have, event.how === 'sell' ? { credits: PRICE.sell } : { parts: PRICE.scrap }) }
    if (event.type === 'ship/bought') next = { ...next, have: put(next.have, Object.fromEntries(Object.entries(event.amounts).map(([id, n]) => [id, -n]))) }
    // The day's end mends what wear it can from the parts.
    if (event.type === 'life/day' && next.worn) {
      const mend = Math.min(next.worn, next.have.parts ?? 0), { worn: _, ...rest } = next
      next = { ...rest, have: put(next.have, { parts: -mend }), ...(next.worn - mend > 0 && { worn: next.worn - mend }) }
    }
    return next
  },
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
