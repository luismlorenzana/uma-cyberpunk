// The fight on screen: what it says, what it teaches, and how it fits. The rules have their own tests.
import { forecast, fromSide, MISSIONS, ordered, playTurn, prepare, replay, same, setupOf, SHAPES, signs, step, strikes, take, TWISTS, unitOf, upcoming, wayOut, type Aim, type Fight, type State, type Turn } from '@cyber/rules/battle'
import { PerspectiveCamera, Vector3 } from 'three'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { Clock } from './board/clock'
import { nearFar } from './board/pixels'
import { castOf, CastContext, INVENTED, type Cast } from './cast'
import { helpFor, turnThatMattered, wasPoor } from './lesson'
import { told } from './outcome'
import { fightSounds, SILENT } from './sound'
import { STAGINGS } from './staging'
import { turnsLeft } from './staging/last-lift'
import { Doll } from './ui/doll'
import { Preview, Strip } from './ui/parts'
import { SignPanel } from './ui/sign'
import { fit, FOV, place, SAFE } from './view'
import { ASK, NOBODY, SHAPE, signName, TWIST } from './words'

const strike = (unit: string, to: readonly [number, number], target: string, part: 'core' | 'right'): Turn & { strike: NonNullable<Turn['strike']> } => ({ unit, to, strike: { target, arm: 'right', part } })
const FIRST = strike('her', [2, 3], 'soldier', 'right')
const STAGED = Object.keys(STAGINGS), cast = (id: string): Cast => castOf(MISSIONS[id]!, STAGINGS[id]!.names)
/** A piece of the page, with everybody it might name. Faces are drawn on a canvas, and there isn't one here. */
const markup = (id: string, page: ReactNode) => renderToStaticMarkup(<CastContext.Provider value={cast(id)}>{page}</CastContext.Provider>)
beforeAll(() => { vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => new Proxy({}, { get: () => () => ({ data: new Uint8ClampedArray(4 * 128 * 128) }), set: () => true }) as never); vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('') })
afterAll(() => { vi.restoreAllMocks() })

describe('teaching (§5)', () => {
  it('keeps every line on the radio to eight words', () => { for (const s of Object.values(STAGINGS)) for (const [k, l] of Object.entries(s.lines)) expect(l.says.split(/\s+/).length, k).toBeLessThanOrEqual(8) })
  it('says what matters when it matters', () => {
    const f = prepare('last-lift', 1)
    const { onLook, onPlayed } = STAGINGS['last-lift']!
    expect(onLook(f.state, FIRST, forecast(f.state, FIRST))).toEqual(['first-look'])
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

describe('Shift change on screen', () => {
  const KIT = { gun: { left: 'shield' } } as const, S = STAGINGS['shift-change']!
  const said = (all: readonly (string | { line: string })[]) => all.map((x) => (typeof x === 'string' ? x : x.line))
  /** Good play to the end, with what was said along the way. */
  const played = () => {
    let f = prepare('shift-change', 7, KIT)
    const lines: string[] = [], goals = [S.goal(f.state, false).want]
    while (!f.state.over) { const next = playTurn(f, wayOut(f.state).turn); lines.push(...said(S.onPlayed(next.played))); f = next.fight; goals.push(S.goal(f.state, false).want) }
    return { f, lines, goals }
  }
  it('has a seat, a staging and a line for everyone it names', () => {
    for (const id of STAGED) {
      const m = MISSIONS[id]!, { lines, last } = STAGINGS[id]!
      for (const u of [...m.units, ...(m.more ?? []), ...(m.above?.relay ?? [])]) expect(cast(id)(u.id).name, u.id).toMatch(/^[A-Z][a-z]/)
      for (const l of Object.values(lines)) expect(m.units.some((u) => u.id === l.who), l.says).toBe(true)
      expect(lines[last.line]).toBeDefined()
    }
  })
  it('says each new thing when it comes, and changes the goal once she’s free', () => {
    const { f, lines, goals } = played()
    expect(f.state.over).toEqual({ won: true })
    for (const line of lines) expect(S.lines[line], line).toBeDefined()
    expect(lines).toEqual(expect.arrayContaining(['behind', 'opened']))
    expect([goals[0], goals.at(-1)]).toEqual(['Open her Collar', 'Walk her out'])
  })
  it('counts her marches down, and gets louder as they go', () => {
    let f = prepare('shift-change', 7, KIT)
    const now = [S.goal(f.state, false).now], loud = [S.tension(f.state)]
    while (!f.state.over) { const u = f.state.units.find((x) => x.id === f.state.acting)!; f = step(f, { unit: u.id, to: [u.x, u.z] }); now.push(S.goal(f.state, false).now); loud.push(S.tension(f.state)) }
const left = now.map((x) => (x === 'The car has her' ? 0 : x === 'Her next march ends in the car' ? 1 : Number(/\d/.exec(x)![0])))
    expect(left).toEqual([...left].sort((a, b) => b - a))
    expect(left[0]).toBe(4)
    expect(left.at(-1)).toBeLessThanOrEqual(1)
    expect(Math.max(...loud)).toBeGreaterThan(loud[0]! + 0.15)
    expect(loud[0]).toBeLessThan(0.45)
  })
})

describe('The dry lock on screen', () => {
  const S = STAGINGS['dry-lock']!
  it('says what it needs to by the end, and the goal follows the cannon and then the clock', () => {
    let f = prepare('dry-lock', 7)
    const lines = new Set<string>(), goals = [S.goal(f.state, false).now]
    while (!f.state.over) { const next = playTurn(f, wayOut(f.state).turn); for (const x of S.onPlayed(next.played)) lines.add(typeof x === 'string' ? x : x.line); f = next.fight; goals.push(S.goal(f.state, false).now) }
    for (const line of lines) expect(S.lines[line], line).toBeDefined()
    expect(lines).toContain('flood')
    // However she was beaten: her arm, her nerve, or her aim.
    expect(['stopped', 'left', 'missed'].some((x) => lines.has(x))).toBe(true)
    expect(goals[0]).toBe('Gate 46 · cannon in 3 rounds')
    expect(goals.some((g) => g.includes('away in'))).toBe(true)
    expect(goals.at(-1)).toBe('They’re away')
  }, 20_000)
  it('an Order shows on the strip and the goal before anybody moves', () => {
    const { state } = prepare('dry-lock', 7), later = ordered(state, [{ kind: 'hold-that-thought', count: 'cannon' }])
    expect(S.goal(later, false).now).toBe('Gate 46 · cannon in 4 rounds')
    expect(upcoming(ordered(state, [{ kind: 'go-now', unit: 'med' }]), 3).map((u) => u.id)).toEqual(['her', 'med', 'blade'])
    expect(state.orders).toBe(2)
  })
  it('names everything on the strip that isn’t somebody’s turn', () => {
    for (const id of STAGED) for (const e of upcoming(prepare(id, 1).state, 60)) if (e.kind !== 'unit') expect(STAGINGS[id]!.cards?.[e.id], e.id).toBeTruthy()
  })
})

describe('without a sound (the owner’s call)', () => {
  it('opens no audio at all while the switch is off', () => {
    expect(fightSounds(false)).toBe(SILENT)
  })
  it('turns the goal urgent as the count runs down', () => {
    const { goal, tension } = STAGINGS['last-lift']!
    let f = prepare('last-lift', 1)
    const close: boolean[] = []
    while (!f.state.over) { close.push(tension(f.state) > 0.8); const u = f.state.units.find((x) => x.id === f.state.acting)!; f = step(f, { unit: u.id, to: [u.x, u.z] }) }
    expect([close[0], close.at(-1)]).toEqual([false, true])
    expect(goal(f.state, false).now).toBe('It’s firing')
  })
})

describe('The three lead fights on screen', () => {
  it.each(['the-challenge', 'the-last-way', 'the-conductor'])('%s says only lines it has, names its goal and its shot, and ends', (id) => {
    const S = STAGINGS[id]!, seats = ['her', 'blade', 'gun', 'net', 'med'], ranks = { bulwark: 3, thruster: 3, launcher: 3, deck: 3, med: 3 } as const
    let f = prepare(id, 7, {}, undefined, id === 'the-conductor' ? Object.fromEntries(seats.map((seat) => [seat, { level: 12, ranks }])) : undefined)
    const lines = new Set<string>(), now = [S.goal(f.state, false).now]
    expect(f.state.mission.units.some((u) => u.id === S.reveal.unit)).toBe(true)
    while (!f.state.over) { const next = playTurn(f, wayOut(f.state).turn); for (const x of S.onPlayed(next.played)) lines.add(typeof x === 'string' ? x : x.line); f = next.fight; now.push(S.goal(f.state, false).now); expect(S.tension(f.state)).toBeLessThanOrEqual(1) }
    for (const line of [...lines, S.last.line, 'start', 'late']) expect(S.lines[line], line).toBeDefined()
    expect(now.some((x) => x.includes('round'))).toBe(true)
    expect(now.at(-1)).toMatch(/^She’s (done|gone)/)
  }, 60_000)
})

describe('left and right are hers', () => {
  it('puts the near arm on the side the rules say', () => {
    // The camera is to the south, so whoever stands south of her is on her near arm's side.
    for (const face of ['E', 'W'] as const) expect(nearFar(face)[0], face).toBe(fromSide({ x: 3, z: 3, face }, [3, 5]))
  })
})

describe('A signature on screen', () => {
  const FIVE = ['her', 'blade', 'gun', 'net', 'med']
  /** Her turn, with three Charge, and what the panel would say. */
  const ready = (id: string): State => { const { state } = prepare('dry-lock', 7), s = structuredClone(state); s.acting = id; unitOf(s, id).charge = 3; return s }
  const said = (s: State, id: string, aim: Aim) => { const u = unitOf(s, id); return markup('dry-lock', <SignPanel state={s} id={id} lines={told(s, take(s, { unit: id, to: [u.x, u.z], sign: aim }).cues, cast('dry-lock'))} />).replace(/<[^>]+>/g, ' ') }
  it('has her own name for it, and words for each half', () => {
    expect(new Set(FIVE.map((id) => signName(INVENTED[id]!, setupOf(prepare('dry-lock', 1).state.mission, id).signature!.shape))).size).toBe(5)
    // And a plain one, all ten different, for whoever's hasn't been written.
    expect(new Set(SHAPES.map((shape) => signName({ ...INVENTED['her']!, sign: undefined }, shape))).size).toBe(10)
    for (const shape of SHAPES) expect(SHAPE[shape] && ASK[shape] && NOBODY[shape]).toBeTruthy()
    for (const twist of TWISTS) expect(TWIST[twist]).toBeTruthy()
  })
  it('says who it hits, which part, and by how much, from the turn itself', () => {
    const s = ready('blade'), aim = signs(s, 'blade').find((a) => a.kind === 'leap' && a.unit === 'lieutenant' && a.part === 'right')!, u = unitOf(s, 'blade')
    const hit = take(s, { unit: 'blade', to: [u.x, u.z], sign: aim }).cues.find((c) => c.kind === 'hit')!
    expect(said(s, 'blade', aim)).toMatch(new RegExp(`Lieutenant, .*−${hit.kind === 'hit' ? hit.amount : 0}`))
  })
  it('says whose place she takes, and who’d be next to a foe for it', () => {
    const s = ready('gun'), foe = unitOf(s, 'front-1'), net = unitOf(s, 'net')
    ;[foe.x, foe.z] = [net.x + 1, net.z]
    expect(said(s, 'gun', { kind: 'swap', unit: 'net' })).toContain('She takes Paper Static’s place, beside the soldier')
    ;[foe.x, foe.z] = [unitOf(s, 'gun').x, unitOf(s, 'gun').z + 1]
    expect(said(s, 'gun', { kind: 'swap', unit: 'net' })).toContain('Paper Static would be beside the soldier')
  })
  it('has a reason for each when there’s nothing for it to do', () => { expect(Object.keys(NOBODY).sort()).toEqual(Object.keys(SHAPE).sort()) })
  it('gets a line when she’s ready', () => { expect(STAGINGS['dry-lock']!.lines.sign).toBeDefined() })
})

describe('the screen', () => {
  it('draws harm on the body, and marks what breaks', () => {
    const { state } = prepare('last-lift', 1), html = renderToStaticMarkup(<Doll mission={state.mission} id="soldier" hp={state.units.find((u) => u.id === 'soldier')!.hp} changes={forecast(state, FIRST).parts} aim={['right', 'legs']} />)
    expect(html).toContain('data-breaks="true"')
    expect(html.match(/data-dim="true"/g)).toHaveLength(2)
  })
  it('says what an answer costs before anything else, and draws it on her own rig', () => {
    const { state } = prepare('shift-change', 1), turn: Turn & { strike: NonNullable<Turn['strike']> } = { unit: 'her', to: [0, 3], strike: { target: 'near', arm: 'right', part: 'core' } }, cast = forecast(state, turn)
    expect(cast.answer!.parts).toHaveLength(4)
    const option = strikes(state, 'her', 'near').find((o) => same(o.to, turn.to))!, none = () => {}
    const html = markup('shift-change', <Preview state={state} option={option} cast={cast} held={[]} onAim={none} onHold={none} />)
    expect(html.indexOf('rg-answer')).toBeGreaterThan(0)
    expect(html.indexOf('rg-answer')).toBeLessThan(html.indexOf('<ul>'))
    expect(html).toContain(`<b>−${cast.answer!.parts.reduce((n, p) => n + p.was - p.now, 0)}</b>`)
    expect(renderToStaticMarkup(<Doll mission={state.mission} id="her" hp={state.units[0]!.hp} changes={cast.answer!.parts} small />)).toContain('data-hit="true"')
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
