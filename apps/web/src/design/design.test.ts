// Uma Design's export holds together: every chart has its numbers in shape, a spec page that exists, and nothing but numbers
// and the rules' words. With DESIGN_EXPORT=1 (`pnpm design:export`) it also writes the full export to .cache/design/design.json,
// where uma-platform's tools/design/sync.mjs reads it.
// @vitest-environment node
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MISSIONS } from '@cyber/rules/battle'
import { describe, expect, it } from 'vitest'
import { MORALE } from '../morale'
import { DEFAULT_TUNING, TUNINGS } from '@luismlorenzana/uma-life'
import { STORES } from '../ship/economy'
import { designExport } from './design'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..')

describe('the design export', () => {
  const exported = designExport({ runs: 6, flights: 20, builtAt: '2027-01-01T00:00:00.000Z' })
  it('gives each chart a stable id, a pillar, a spec page that exists, and one number for every x', () => {
    expect(exported.schema).toBe(1)
    expect(new Set(exported.charts.map((c) => c.id)).size).toBe(exported.charts.length)
    for (const chart of exported.charts) {
      expect(['bonds', 'place', 'fight', 'bigger']).toContain(chart.pillar)
      expect(existsSync(join(root, chart.spec.path)), chart.spec.path).toBe(true)
      expect(chart.series.length).toBeGreaterThan(0)
      for (const series of chart.series) {
        expect(series.values).toHaveLength(chart.x.values.length)
        for (const v of series.values) expect(v === null || Number.isFinite(v)).toBe(true)
      }
    }
    expect(existsSync(join(root, exported.life.spec.path))).toBe(true)
  })
  it('charts every one of the canon’s four pillars (#352)', () => {
    for (const pillar of ['bonds', 'place', 'fight', 'bigger']) expect(exported.charts.some((c) => c.pillar === pillar), pillar).toBe(true)
  })
  it('reads its numbers from the rules and the game’s own Morale', () => {
    const chart = (id: string) => exported.charts.find((c) => c.id === id)!
    // A short mission, a standard one and an Operation: a fourth cost would need its own word on the chart.
    expect(new Set(Object.values(MISSIONS).map((m) => (m as { bar?: number }).bar).filter((n) => typeof n === 'number')).size).toBe(3)
    expect(chart('bonds.spend').series[0]!.values).toHaveLength(4)
    expect(chart('fight.winrate').series[0]!.values.every((v) => v !== null && v >= 0 && v <= 100)).toBe(true)
    expect(chart('growth.crew').series.length).toBeGreaterThan(0)
    expect(exported.life.tuning.bar.talk).toBe(MORALE.bar.talk)
    // Bonds on this game's own tuning, and the bridge from real sorties: seven of them, the picket landed under by random orders now and
    // then (about one in twelve, docs/bridge.md) and the six cues' ships all but never, and every one by a captain who looks ahead.
    // What Life plays aboard against Life's shared table, read from Life, not from our own constants (docs/life.md, "The pace").
    const fill = chart('bonds.fill'), kinds = ['talk', 'eat', 'supper', 'hand', 'outing'] as const
    expect(fill.series.map((x) => x.values)).toEqual([kinds.map((k) => TUNINGS.cyberpunk.bar[k]), kinds.map((k) => DEFAULT_TUNING.bar[k])])
    expect(fill.series[0]!.values.slice(0, 3).every((v, i) => (v as number) < (fill.series[1]!.values[i] as number))).toBe(true)
    const landed = chart('bigger.landed')
    expect(landed.x.values).toHaveLength(13)
    expect(landed.series[0]!.values[0]).toBeLessThan(30)
    expect(landed.series[0]!.values.slice(1, 7).every((v) => v !== null && v < 5)).toBe(true)
    // The patrols, the picket with a way: at most about one in twelve (docs/bridge.md, "Patrols").
    expect(landed.series[0]!.values.slice(7).every((v) => v !== null && v < 15)).toBe(true)
    expect(landed.series[1]!.values.every((v) => v !== null)).toBe(true)
    // The place you run: the ship's stores whole, and their charts, the pace a line a day for three months.
    expect(exported.stores.stores.credits.cap).toBe(STORES.stores.credits.cap)
    expect(existsSync(join(root, exported.stores.spec.path))).toBe(true)
    expect(exported.charts.filter((c) => c.pillar === 'place').map((c) => c.id)).toEqual(['place.stores', 'place.pay', 'place.buy', 'place.hotspots', 'place.season', 'place.pace'])
    expect(chart('place.season').series.map((s) => s.values.length)).toEqual([30, 30, 30])
    expect(chart('place.pace').series.map((s) => s.values.length)).toEqual([90, 90, 90])
  })
  it.runIf(process.env.DESIGN_EXPORT === '1')('writes the full export', () => {
    const file = join(root, '.cache', 'design', 'design.json')
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, JSON.stringify(designExport()) + '\n')
    console.log(`Wrote ${file}`)
  }, 600_000)
})
