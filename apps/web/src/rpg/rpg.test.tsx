import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { forecast, fromSide, MISSIONS, ordered, playTurn, launch, lookAhead, PICKET, prepare, replay, sail, same, setupOf, SHIP_PARTS, signs, step, strikes, take, unfit, unitOf, upcoming, wayOut, type Aim, type Command, type Ship, type ShipCue, type Fight, type State, type Turn } from '@cyber/rpg'
import { PerspectiveCamera, Vector3 } from 'three'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { Clock } from './board/clock'
import { nearFar } from './board/pixels'
import { choices, fit as wear, kitOf, rigsOf, SLOTS, stockOf, type Rigs } from './hangar'
import { SEATS } from './cast'
import { helpFor, turnThatMattered, wasPoor } from './lesson'
import { fightSounds, SILENT, SOUND_ON } from './sound'
import { STAGINGS } from './staging'
import { turnsLeft } from './staging/last-lift'
import { Doll } from './ui/doll'
import { Preview, Strip } from './ui/parts'
import { SignPanel } from './ui/sign'
import { fit, FOV, place, SAFE } from './view'
import { Mine } from './Bridge'
import { CREWED, PARTS, PICKET_STAGE } from './staging/picket'
import { ASK, NOBODY, PART, SHAPE, signName, TWIST } from './words'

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
    for (const [id, m] of Object.entries(MISSIONS)) {
      for (const u of m.units) expect(SEATS[u.id], u.id).toBeDefined()
      const { lines, last } = STAGINGS[id]!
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
    for (const [id, m] of Object.entries(MISSIONS)) for (const e of upcoming(prepare(id, 1).state, 60)) if (e.kind !== 'unit') expect(STAGINGS[m.id]!.cards?.[e.id], e.id).toBeTruthy()
  })
})

describe('the Hangar', () => {
  const m = MISSIONS['dry-lock']!, came = rigsOf(m), stock = stockOf(m, [])
  const count = (rigs: Rigs, key: string) => Object.values(rigs).flatMap((r) => [`core/${r.core}`, `legs/${r.legs}`, `back/${r.back}`, `arm/${r.left}`, `arm/${r.right}`]).filter((k) => k === key).length
  it('never hands out more of a part than there is: it swaps, and nobody’s left short', () => {
    // The only launcher is on Night Ferry. Paper Static takes it, and Night Ferry gets her Deck.
    const next = wear(stock, came, 'net', 'back', 'launcher') as Rigs
    expect([next['net']!.back, next['her']!.back]).toEqual(['launcher', 'deck'])
    for (const [key, n] of stock) expect(count(next, key), key).toBeLessThanOrEqual(n)
    expect(wear(stock, came, 'her', 'left', 'maul')).toBe('That’s more than she can carry.')
    expect(wear(stock, came, 'blade', 'right', 'shield')).toBe('She’d have nothing to strike with.')
  })
  it('stays honest however it’s used', () => {
    let rigs = came, n = 0
    for (let i = 0; i < 400; i += 1) {
      const id = Object.keys(came)[(i * 7) % 5]!, slot = SLOTS[(i * 3) % 5]!, all = choices(stock, rigs, id, slot), pick = all[(i * 11) % all.length]!, next = wear(stock, rigs, id, slot, pick.part)
      expect(typeof next === 'string').toBe(pick.no !== null)
      if (typeof next !== 'string') { rigs = next; n += 1 }
      for (const [key, most] of stock) expect(count(rigs, key), key).toBeLessThanOrEqual(most)
      for (const r of Object.values(rigs)) expect(unfit(r)).toBeNull()
    }
    expect(n).toBeGreaterThan(100)
    expect(prepare('dry-lock', 1, kitOf(m, rigs)).state.units).toHaveLength(m.units.length)
  })
  it('has what was kept from the fights before, and keeps only what changed', () => {
    expect(choices(stock, came, 'her', 'legs').some((c) => c.part === 'runners')).toBe(false)
    expect(choices(stockOf(m, ['legs/runners', 'arm/cannon']), came, 'her', 'legs').find((c) => c.part === 'runners')).toMatchObject({ free: 1, no: null })
    expect(kitOf(m, came)).toEqual({})
    expect(Object.keys(kitOf(m, wear(stock, came, 'her', 'core', 'light') as Rigs))).toEqual(['her'])
  })
  it('has a name and a line for every part and every job', () => {
    for (const key of [...stock.keys(), 'legs/runners']) expect(PART[key.split('/')[1]!], key).toBeDefined()
  })
})

describe('without a sound (the owner’s call)', () => {
  it('opens no audio at all while the switch is off', () => {
    expect(SOUND_ON).toBe(false)
    expect(fightSounds()).toBe(SILENT)
    for (const file of ['Slice.tsx', 'StoryBattle.tsx', 'Battle.tsx']) expect(readFileSync(join(SRC, 'rpg', file), 'utf8'), file).not.toContain('standInSounds')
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
  const said = (s: State, id: string, aim: Aim) => { const u = unitOf(s, id); return renderToStaticMarkup(<SignPanel state={s} id={id} from={[u.x, u.z]} cues={take(s, { unit: id, to: [u.x, u.z], sign: aim }).cues} />).replace(/<[^>]+>/g, ' ') }
  it('has her own name for it, and words for each half', () => {
    expect(new Set(FIVE.map(signName)).size).toBe(5)
    expect(FIVE.map(signName)).not.toContain('Signature')
    for (const id of FIVE) { const { shape, twist } = setupOf(prepare('dry-lock', 1).state.mission, id).signature!; expect(SHAPE[shape] && ASK[shape] && TWIST[twist]).toBeTruthy() }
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

describe('The picket on screen', () => {
  // Faces are drawn on a canvas, and there isn't one here.
  beforeAll(() => { vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, toDataURL: () => '', getContext: () => new Proxy({}, { get: () => () => ({ data: new Uint8ClampedArray(4 * 128 * 128) }), set: () => true }) }) }) })
  afterAll(() => { vi.unstubAllGlobals() })
  const fly = (rounds: Command[][]) => { let s = launch(PICKET); const lines = new Set<string>(); for (const r of rounds) { const n = sail(s, r); s = n.ship; for (const x of PICKET_STAGE.onRound(s, n.cues)) lines.add(typeof x === 'string' ? x : x.line) } return { s, lines } }
  it('has a word for every part, up there and down here, somebody at every station, and eight words a line', () => {
    for (const p of SHIP_PARTS) expect(PARTS[p].name && PARTS[p].below && PARTS[p].gone).toBeTruthy()
    for (const id of Object.values(CREWED)) expect(SEATS[id]).toBeDefined()
    for (const [k, l] of Object.entries(PICKET_STAGE.lines)) { expect(l.says.split(/\s+/).length, k).toBeLessThanOrEqual(8); expect(SEATS[l.who], k).toBeDefined() }
  })
  it('says what it needs to by the end, and only lines it has', () => {
    const { s, lines } = fly([[], [{ do: 'raise', side: 'bow' }], [{ do: 'fire', at: 'relay' }, { do: 'fire', at: 'relay' }]])
    for (const line of lines) expect(PICKET_STAGE.lines[line], line).toBeDefined()
    expect([...lines]).toEqual(expect.arrayContaining(['fighters', 'run', 'broke', 'aim']))
    expect(PICKET_STAGE.goal(s).now).toBe('Round 4 of 5 · far, two steps to go')
  })
  it('shows what’s coming at each side, what a raised shield would hold, and which station it’d cost', () => {
    const s: Ship = { ...launch(PICKET), shield: { port: 10, bow: 4, starboard: 10 } }, none = () => {}
    const html = (given: Command[]) => { const ahead = lookAhead(s, given)!; return renderToStaticMarkup(<Mine shown={s} after={ahead.ship} given={given} struck={null} plan={(from) => ahead.cues.find((c): c is Extract<ShipCue, { kind: 'taken' }> => c.kind === 'taken' && c.from === from)} choosing onRaise={none} onMend={none} onReroute={none} />) }
    expect(html([])).toContain('data-through="true">−9')
    expect(html([])).toContain('data-dies="true"')
    expect(html([])).toContain('→ 31')
    const raised = html([{ do: 'raise', side: 'bow' }])
    expect(raised).toContain('12<em>+8</em>')
    expect(raised).not.toContain('data-dies')
  })
  it('puts what’s falling on the strip, and somebody says so before anyone moves', () => {
    const under = prepare('dry-lock', 7, {}, { broken: [], low: false, quick: false, hard: false }).state, alone = prepare('dry-lock', 7).state, S = STAGINGS['dry-lock']!
    expect(S.opens!(under)).toEqual(['shells'])
    expect(S.opens!(alone)).toEqual([])
    for (const c of under.mission.changes!) expect(S.cards![c.id], c.id).toBeDefined()
    expect(renderToStaticMarkup(<Strip state={under} length={7} cancelled={false} cards={S.cards} />)).toContain('data-shells="true"')
    for (const u of under.mission.units) expect(SEATS[u.id], u.id).toBeDefined()
  })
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
    const html = renderToStaticMarkup(<Preview state={state} option={option} cast={cast} held={[]} onAim={none} onHold={none} />)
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
