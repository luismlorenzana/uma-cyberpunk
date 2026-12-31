// The pace of Morale aboard (docs/life.md, "Morale aboard"): what a chapter's fights cost the five, and what crew life gives back, with
// the numbers this game passes Life. Each figure here is one the page gives.
import { boardFor, MISSIONS } from '@cyber/rules/battle'
import { DEFAULT_TUNING, TUNINGS } from '@luismlorenzana/uma-life'
import { beforeAll, describe, expect, it } from 'vitest'
import { MORALE } from './morale'

beforeAll(async () => { await import('./roster') })
const bar = () => TUNINGS.cyberpunk.bar
/** What one Heroine spends on a chapter she fights both of: its road and its objective (§11: 10, 15 or 25 a mission). */
const chapter = (at: string) => [boardFor(`${at}/road`), boardFor(`${at}/objective`)].reduce((n, id) => n + (MISSIONS[[id].flat()[0] as string]!.bar ?? 0), 0)

describe('Morale aboard', () => {
  it('is this game’s own, passed to Life once the game starts, and nobody else’s changes', () => {
    expect(bar()).toMatchObject(MORALE.bar)
    expect(bar().out).toBe(DEFAULT_TUNING.bar.out)
    expect([TUNINGS.farm.bar.talk, TUNINGS.quest.bar.eat]).toEqual([DEFAULT_TUNING.bar.talk, DEFAULT_TUNING.bar.eat])
  })
  it('costs a first-act chapter 25 each, an Operation 35, and none of them empties a full bar', () => {
    expect([chapter('party/1/strike'), chapter('party/1/freed')]).toEqual([25, 25])
    expect([chapter('home/nacre/capital'), chapter('home/nacre/node')]).toEqual([35, 35])
    // The finales, and a pair's: its road and first linked board for the first five, the second board alone for the second five.
    expect([chapter('story/finale-1'), chapter('story/finale-2'), chapter('pair/1/crossing'), chapter('pair/1/expedition')]).toEqual([35, 35, 35, 35])
    expect([boardFor('pair/1/crossing/objective'), boardFor('pair/1/expedition/objective')].map((b) => MISSIONS[(b as readonly string[])[1]!]!.bar)).toEqual([25, 25])
  })
  it('gives back a first-act chapter’s cost in a busy day aboard, and an Operation’s with a port day besides', () => {
    // Two hands on watch, a meal with three and a word at the hatch, then supper with four: the most a watch day gives the five.
    const busy = 2 * bar().hand + 3 * bar().eat + bar().talk + TUNINGS.cyberpunk.supperSeats * bar().supper
    // Ashore twice, each going taking both visits of a part, and an evening out.
    const port = 2 * bar().outing + bar().out
    expect([busy, port]).toEqual([125, 85])
    expect(busy).toBe(5 * chapter('party/1/strike'))
    expect(busy).toBeLessThan(5 * chapter('home/nacre/capital'))
    expect(busy + port).toBeGreaterThanOrEqual(5 * chapter('home/nacre/capital'))
  })
  it('tops her up a little for a talk, a meal or supper, less than anywhere else, and more ashore', () => {
    for (const k of ['talk', 'eat', 'supper'] as const) expect(bar()[k]).toBeLessThan(DEFAULT_TUNING.bar[k])
    expect(bar().outing).toBeGreaterThan(DEFAULT_TUNING.bar.outing)
  })
})
