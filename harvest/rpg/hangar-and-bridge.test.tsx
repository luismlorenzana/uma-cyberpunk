// What the Hangar and the bridge are held to. These ran beside the app's own `battle.test.tsx`, and go back there with the packet that
// takes each: the imports already say where from.
import { MISSIONS, launch, lookAhead, PICKET, prepare, sail, SHIP_PARTS, unfit, type Command, type Ship, type ShipCue } from '@cyber/rules/battle'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { Mine } from './Bridge'
import { choices, fit as wear, kitOf, rigsOf, SLOTS, stockOf, type Rigs } from './hangar'
import { STAGINGS } from './staging'
import { CREWED, PARTS, PICKET_STAGE } from './staging/picket'
import { Strip } from './ui/parts'
import { PART } from './words'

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
