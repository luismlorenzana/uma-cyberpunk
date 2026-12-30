// Uma Design's numbers for Cyberpunk (uma-platform's docs/platform-app/README.md, "Uma Design"): every chart the design page
// draws for this game, computed here from the real rules and the game's own players, never typed by hand. `pnpm design:export`
// writes it as JSON to .cache/design/design.json, which uma-platform's tools/design/sync.mjs reads. Numbers and the rules' own
// words only: no story text, no names and no mission ids. Each chart names the spec page its numbers come from. It lives beside
// the app because Life's tuning, which it exports, is the app's (morale.ts). It isn't part of the game.
import {
  CHARGE_MAX, careful, CREW_MOST, crewHas, GAINS, JOB_COST, MISSIONS, PARTNER_AT, prepare, RANK_AT, RESONANCE_BAR, rushes, step, waits,
  type Gain, type Player,
} from '@cyber/rules/battle'
import { TUNINGS, type Tuning } from '@luismlorenzana/uma-life'
import { tuneMorale } from '../morale'
import { BUY, EXTRACTOR, HOTSPOTS, OPERATION_WEAR, PAY, PRICE, RICHER, STORES, WEAR } from '../ship/economy'
import { GATHER_FROM, pace } from '../ship/pace'

export type Pillar = 'bonds' | 'place' | 'fight' | 'bigger'
export interface Chart {
  /** Stable across exports, so the page can set the three games' charts of one id side by side. */
  id: string
  pillar: Pillar
  title: string
  kind: 'bar' | 'line'
  /** The page in this repo the numbers come from, and the part of it. */
  spec: { path: string; label: string }
  x: { label: string; values: (string | number)[] }
  y: { label: string; unit?: string }
  series: { id: string; label: string; values: (number | null)[] }[]
  /** Each series in its own small chart, on its own scale (for series measured in different things). */
  facet?: boolean
  note?: string
}
export interface DesignExport {
  schema: 1
  game: 'cyberpunk'
  builtAt: string
  charts: Chart[]
  /** Life's tuning as this game plays it (the shared table, with Morale's own numbers over it): uma-platform draws what time
   * together fills, her road's pace and Life's simulator from it. */
  life: { tuning: Tuning; spec: { path: string; label: string } }
  /** The ship's stores as this game plays them (uma-life's `stores()`: docs/ship.md, "The ship's stores" and "Gathering"): what each
   * starts with and holds, the standing orders, the cutters' runs, what fights pay and wear, the prices, what the ship buys, and the
   * freed worlds' hotspots. The charts draw them; these are the numbers whole. */
  stores: {
    stores: typeof STORES.stores; orders: typeof STORES.orders; runs: typeof STORES.runs
    pay: typeof PAY; wear: { sortie: number; operation: number }; price: typeof PRICE; buy: typeof BUY
    hotspots: typeof HOTSPOTS; richer: number; extractor: typeof EXTRACTOR
    spec: { path: string; label: string }
  }
}

const SPEC = 'docs/rpg/definition.md'
const SHIP = 'docs/ship.md'
const round = (n: number, places = 1) => Math.round(n * 10 ** places) / 10 ** places
/** The mission the simulator measures: the first standard one the docs' own commands use (simulate.test.ts). */
const MEASURED = 'dry-lock'

/** The fight: how often a mission is won by how well its player chooses, and what the crew's jobs cost in Charge. */
function fight(runs: number): Chart[] {
  const players: readonly (readonly [string, (i: number) => Player])[] = [
    ['Waits', () => waits], ['Rushes', () => rushes], ['Chooses well half the time', (i) => careful(0.5, i)],
    ['Three times in four', (i) => careful(0.75, i)], ['Seven times in eight', (i) => careful(0.875, i)], ['Always chooses well', (i) => careful(1, i)],
  ]
  const tallies = players.map(([, player]) => {
    let won = 0, turns = 0
    for (let i = 0; i < runs; i += 1) {
      let f = prepare(MEASURED, i)
      const chooses = player(i)
      while (!f.state.over && f.turns.length < 80) f = step(f, chooses(f.state))
      if (f.state.over?.won) { won += 1; turns += f.turns.length }
    }
    return { won: won / runs, turns: won ? turns / won : null }
  })
  const jobs = Object.entries(JOB_COST)
  return [
    { id: 'fight.winrate', pillar: 'fight', title: 'How often a standard mission is won, by how well you choose', kind: 'bar', spec: { path: SPEC, label: '§4, a battle; the simulator' }, facet: true,
      x: { label: 'How it plays', values: players.map(([word]) => word) }, y: { label: 'Missions won', unit: '%' },
      series: [{ id: 'won', label: 'Won', values: tallies.map((t) => round(t.won * 100)) }, { id: 'turns', label: 'Turns to win', values: tallies.map((t) => (t.turns === null ? null : round(t.turns))) }],
      note: `${runs} seeded missions each, played with the real rules by the game's own players.` },
    { id: 'fight.costs', pillar: 'fight', title: 'What each job costs in Charge', kind: 'bar', spec: { path: SPEC, label: '§4, Charge: spend it or hold it' },
      x: { label: 'Job', values: jobs.map(([job]) => job) }, y: { label: 'Charge' },
      series: [{ id: 'charge', label: 'Charge', values: jobs.map(([, n]) => n) }], note: `She holds ${CHARGE_MAX} Charge at most.` },
  ]
}

const GAIN_WORD: Record<Gain, string> = { landing: 'Landing tiles', shelf: 'Parts on the shelf', carry: 'Carrying', health: 'Health' }
/** Growing: what each crew level has given, and the missions before each job rank and partner rank. */
function growth(): Chart[] {
  const levels = Array.from({ length: CREW_MOST }, (_, i) => i + 1)
  const gains = [...new Set(GAINS)]
  return [
    { id: 'growth.crew', pillar: 'fight', title: 'What the crew’s level has given, level by level', kind: 'line', spec: { path: SPEC, label: '§10, levels, jobs and partners' },
      x: { label: 'Crew level', values: levels }, y: { label: 'Given so far' },
      series: gains.map((g) => ({ id: g, label: GAIN_WORD[g], values: levels.map((l) => crewHas(l)[g]) })), note: 'One level a story mission.' },
    { id: 'growth.ranks', pillar: 'fight', title: 'Missions in a job before each rank', kind: 'bar', spec: { path: SPEC, label: '§10, levels, jobs and partners' },
      x: { label: 'Rank', values: RANK_AT.map((_, i) => `${i + 1}`) }, y: { label: 'Missions' }, series: [{ id: 'missions', label: 'Missions', values: [...RANK_AT] }] },
    { id: 'growth.partners', pillar: 'bonds', title: 'Missions together before each partner rank', kind: 'bar', spec: { path: SPEC, label: '§10, levels, jobs and partners' },
      x: { label: 'Partner rank', values: PARTNER_AT.map((_, i) => `${i + 1}`) }, y: { label: 'Missions together' }, series: [{ id: 'missions', label: 'Missions', values: [...PARTNER_AT] }] },
  ]
}

/** Bonds, from the fight's side: what a mission takes from her Morale. What fills it is Life's, with Morale's numbers, and
 * uma-platform draws that from the tuning below. */
function bonds(): Chart[] {
  // The missions' own costs, least first: a short one, a standard one and an Operation (§11). The test holds there to be three.
  const costs = [...new Set(Object.values(MISSIONS).map((m) => (m as { bar?: number }).bar).filter((n): n is number => typeof n === 'number'))].sort((a, b) => a - b)
  return [
    { id: 'bonds.spend', pillar: 'bonds', title: 'What a mission takes from her Morale', kind: 'bar', spec: { path: SPEC, label: '§11, what a bond does here' },
      x: { label: 'The mission', values: ['A short mission', 'A standard mission', 'An Operation', 'Calling her name, on top'] }, y: { label: 'Morale' },
      series: [{ id: 'morale', label: 'Morale', values: [...costs, RESONANCE_BAR] }], note: 'The same won or lost.' },
  ]
}

const STORE_WORD: Record<string, string> = { credits: 'Credits', parts: 'Parts', galley: 'The galley’s stores' }
/** The place you run: the ship's stores, what fills and empties them, what they buy, the freed worlds, and the pace over three months. */
function place(): Chart[] {
  const stores = Object.entries(STORES.stores) as [string, { start: number; cap?: number }][]
  const fights = [['A short mission', PAY.short], ['A standard mission', PAY.standard], ['An Operation', PAY.operation], ['A sortie landed', PAY.sortie]] as const
  const buys = [['A room fitted', BUY.room], ['Plating', BUY.plating], ['Armour', BUY.armour], ['A condenser', BUY.condenser]] as const
  const hotspots = Object.entries(HOTSPOTS).map(([kind, h]) => [kind, Object.values(h.daily)[0]!, Object.values(h.cap)[0]!] as const)
  const without = pace(90), withIt = pace(90, { gathering: true }), days = without.days.map((_, i) => i + 1)
  return [
    { id: 'place.stores', pillar: 'place', title: 'What each of the ship’s stores starts with, and holds', kind: 'bar', spec: { path: SHIP, label: 'The ship’s stores' },
      x: { label: 'Store', values: stores.map(([id]) => STORE_WORD[id] ?? id) }, y: { label: 'Amount' },
      series: [{ id: 'start', label: 'Starts', values: stores.map(([, s]) => s.start) }, { id: 'cap', label: 'Holds', values: stores.map(([, s]) => s.cap ?? null) }],
      note: `The crew eat ${-STORES.orders.standard.galley} of the galley’s stores a day, ${-STORES.orders.lean.galley} on half rations.` },
    { id: 'place.pay', pillar: 'place', title: 'What a won fight pays', kind: 'bar', spec: { path: SHIP, label: 'The ship’s stores' }, facet: true,
      x: { label: 'The fight', values: fights.map(([word]) => word) }, y: { label: 'Paid' },
      series: [{ id: 'credits', label: 'Credits', values: fights.map(([, p]) => p.credits) }, { id: 'parts', label: 'Parts', values: fights.map(([, p]) => p.parts) }],
      note: `A sortie takes ${WEAR} parts to mend and an Operation’s board ${OPERATION_WEAR}; nothing if it’s lost.` },
    { id: 'place.buy', pillar: 'place', title: 'What the ship buys, each once', kind: 'bar', spec: { path: SHIP, label: 'The ship’s stores' }, facet: true,
      x: { label: 'What', values: buys.map(([word]) => word) }, y: { label: 'Costs' },
      series: [{ id: 'credits', label: 'Credits', values: buys.map(([, b]) => b.credits) }, { id: 'parts', label: 'Parts', values: buys.map(([, b]) => (b as { parts?: number }).parts ?? 0) }],
      note: `At port the galley’s stores cost ${PRICE.galley} credits each, parts ${PRICE.part}; a kept part sells for ${PRICE.sell}.` },
    { id: 'place.hotspots', pillar: 'place', title: 'What a freed world’s hotspots give a day, and hold', kind: 'bar', spec: { path: SHIP, label: 'Gathering' },
      x: { label: 'Hotspot', values: hotspots.map(([kind]) => kind) }, y: { label: 'Amount' },
      series: [{ id: 'daily', label: 'A day', values: hotspots.map(([, d]) => d) }, { id: 'rich', label: 'A day, where the world’s rich in it', values: hotspots.map(([, d]) => d * RICHER) }, { id: 'cap', label: 'Holds', values: hotspots.map(([, , c]) => c) }],
      note: `An extractor costs ${EXTRACTOR.parts} parts, one a world; a haul brings it home after ${STORES.runs.haul.days} days or an Operation’s board.` },
    { id: 'place.pace', pillar: 'place', title: 'The ship’s credits over three months, with and without the gathering', kind: 'line', spec: { path: SHIP, label: 'The pace' },
      x: { label: 'Day', values: days }, y: { label: 'Credits' },
      series: [{ id: 'without', label: 'Without the gathering', values: without.days.map((d) => d.credits ?? 0) }, { id: 'with', label: `With it, from day ${GATHER_FROM}`, values: withIt.days.map((d) => d.credits ?? 0) }],
      note: `Everything bought by day ${without.bought.at(-1)} without the gathering, by day ${withIt.bought.at(-1)} with it; the strongbox holds ${STORES.stores.credits.cap}.` },
  ]
}

/** Everything the design page reads for Cyberpunk. `runs` keeps the test quick; the export plays more. */
export function designExport({ runs = 100, builtAt = new Date().toISOString() } = {}): DesignExport {
  tuneMorale()
  return {
    schema: 1, game: 'cyberpunk', builtAt,
    charts: [...fight(runs), ...growth(), ...bonds(), ...place()],
    life: { tuning: TUNINGS.cyberpunk, spec: { path: 'docs/life.md', label: 'Morale aboard' } },
    stores: {
      stores: STORES.stores, orders: STORES.orders, runs: STORES.runs, pay: PAY, wear: { sortie: WEAR, operation: OPERATION_WEAR }, price: PRICE, buy: BUY,
      hotspots: HOTSPOTS, richer: RICHER, extractor: EXTRACTOR, spec: { path: SHIP, label: 'The ship’s stores' },
    },
  }
}
