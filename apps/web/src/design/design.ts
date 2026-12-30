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
  /** The ship's stores, once it has them (uma-life's `stores()`, #329); null until then. */
  stores: null
}

const SPEC = 'docs/rpg/definition.md'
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

/** Everything the design page reads for Cyberpunk. `runs` keeps the test quick; the export plays more. */
export function designExport({ runs = 100, builtAt = new Date().toISOString() } = {}): DesignExport {
  tuneMorale()
  return {
    schema: 1, game: 'cyberpunk', builtAt,
    charts: [...fight(runs), ...growth(), ...bonds()],
    life: { tuning: TUNINGS.cyberpunk, spec: { path: 'docs/life.md', label: 'Morale aboard' } },
    stores: null,
  }
}
