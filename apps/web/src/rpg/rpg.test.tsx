import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { forecast, playTurn, prepare, replay, step, wayOut, type Fight, type Turn } from '@cyber/rpg'
import { PerspectiveCamera, Vector3 } from 'three'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Clock } from './board/clock'
import { helpFor, onLook, onPlayed, turnThatMattered, wasPoor } from './lesson'
import { Doll } from './ui/doll'
import { fit, FOV, place, SAFE } from './view'
import { LINES, turnsLeft } from './words'

const SRC = join(__dirname, '..')
const strike = (unit: string, to: readonly [number, number], target: string, part: 'core' | 'right'): Turn & { strike: NonNullable<Turn['strike']> } => ({ unit, to, strike: { target, arm: 'right', part } })
const FIRST = strike('her', [2, 3], 'soldier', 'right')

describe('the RPG beside the live game', () => {
  it('is never imported by it, so its first load can’t grow', () => {
    const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? (p === join(SRC, 'rpg') ? [] : walk(p)) : /\.(ts|tsx|css)$/.test(f) ? [p] : [] })
    for (const file of walk(SRC)) expect(readFileSync(file, 'utf8'), file).not.toMatch(/@cyber\/rpg|from '\.\.?\/(\.\.\/)*rpg\//)
  })
})

describe('teaching (§5)', () => {
  it('keeps every line on the radio to eight words', () => { for (const [k, l] of Object.entries(LINES)) expect(l.says.split(/\s+/).length, k).toBeLessThanOrEqual(8) })
  it('says what matters when it matters', () => {
    const f = prepare('last-lift', 1)
    expect(onLook('soldier', forecast(f.state, FIRST))).toEqual(['first-look'])
    const one = playTurn(f, FIRST)
    expect(onPlayed(one.played)).toContain('turned')
  })
  it('hints only after a turn that could have gone much better', () => {
    const { state } = prepare('last-lift', 1)
    expect(wasPoor(state, FIRST)).toBe(false)
    expect(wasPoor(state, { unit: 'her', to: [2, 5] })).toBe(true)
    expect(helpFor(state, false)).toBeNull()
    expect(helpFor(state, true)).toEqual({ tile: wayOut(state).turn.to, late: false })
  })
  it('says so when it’s too late', () => {
    let f = prepare('last-lift', 1)
    while (helpFor(f.state, false)?.late !== true) { const u = f.state.units.find((x) => x.id === f.state.acting)!; f = step(f, { unit: u.id, to: [u.x, u.z] }) }
    expect(f.state.over).toBeNull()
    expect(helpFor(f.state, false)).toEqual({ tile: null, late: true })
  })
  it('offers the last turn it could still be won from', () => {
    let f: Fight = step(prepare('last-lift', 1), FIRST)
    f = step(f, strike('hand', [4, 3], 'soldier', 'core'))
    const slip = f.turns.length
    while (!f.state.over) f = step(f, { unit: f.state.acting!, to: [f.state.units.find((u) => u.id === f.state.acting)!.x, f.state.units.find((u) => u.id === f.state.acting)!.z] })
    expect(f.state.over).toMatchObject({ won: false })
    const from = turnThatMattered(f)
    expect(from).toBeGreaterThanOrEqual(slip)
    expect(wayOut(step(f, { rewind: from }).state).won).toBe(true)
    if (from + 1 < f.turns.length) expect(wayOut(replay(f.mission, f.seed, f.turns.slice(0, from + 1)).state).won).toBe(false)
  })
  it('counts the player’s turns down, not the clock’s', () => {
    let f = prepare('last-lift', 1)
    const seen = [turnsLeft(f.state, 'cannon')]
    for (const t of [FIRST, strike('hand', [4, 3], 'soldier', 'core')]) { f = step(f, t); seen.push(turnsLeft(f.state, 'cannon')) }
    expect(seen).toEqual([6, 5, 4])
  })
})

describe('the screen', () => {
  it('draws harm on the body, and marks what breaks', () => {
    const { state } = prepare('last-lift', 1), html = renderToStaticMarkup(<Doll mission={state.mission} id="soldier" hp={state.units.find((u) => u.id === 'soldier')!.hp} changes={forecast(state, FIRST).parts} aim={['right', 'legs']} />)
    expect(html).toContain('data-breaks="true"')
    expect(html.match(/data-dim="true"/g)).toHaveLength(2)
  })
  it.each([[844, 390], [667, 375], [932, 430]])('fits the whole board clear of the strip and the buttons at %i×%i', (w, h) => {
    const camera = new PerspectiveCamera(FOV, w / h, 1, 400), points = [-3.5, 3.5].flatMap((x) => [-3, 3].flatMap((z) => [0, 1.6].map((y) => new Vector3(x, y, z))))
    camera.updateProjectionMatrix()
    place(camera, fit(camera, points, [0, 0, 0]))
    for (const p of points) {
      const q = p.clone().project(camera), x = (q.x + 1) / 2, y = (1 - q.y) / 2
      expect(x).toBeGreaterThan(SAFE.left - 0.01); expect(x).toBeLessThan(SAFE.right + 0.01)
      expect(y).toBeGreaterThan(SAFE.top - 0.02); expect(y).toBeLessThan(SAFE.bottom + 0.02)
    }
  })
  it('plays on its own clock: faster, frozen, or stepped by hand', async () => {
    const clock = new Clock(), seen: number[] = []
    let done = false
    void clock.tween(100, (t) => seen.push(t), (t) => t).then(() => { done = true })
    clock.tick(50); clock.freeze(30); clock.tick(30); clock.speed = 5; clock.tick(10)
    await Promise.resolve()
    expect(seen).toEqual([0.5, 1])
    expect(done).toBe(true)
    expect(clock.busy).toBe(false)
  })
})
