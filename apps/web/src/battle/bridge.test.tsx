// What the bridge is held to (docs/bridge.md). The Hangar's half is `hangar.test.ts`.
import { launch, lookAhead, MISSIONS, PICKET, prepare, sail, SHIP_PARTS, type Command, type Ship, type ShipCue } from '@cyber/rules/battle'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { Mine } from './Bridge'
import { STAGINGS } from './staging'
import { CREWED, PARTS, PICKET_STAGE } from './staging/picket'
import { castOf, CastContext, INVENTED } from './cast'
import { Strip } from './ui/parts'

/** Faces and names come from whoever's in the fight. */
const inCast = (node: ReactNode) => renderToStaticMarkup(<CastContext.Provider value={castOf(MISSIONS['dry-lock']!)}>{node}</CastContext.Provider>)
describe('The picket on screen', () => {
  // Faces are drawn on a canvas, and there isn't one here.
  beforeAll(() => { vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, toDataURL: () => '', getContext: () => new Proxy({}, { get: () => () => ({ data: new Uint8ClampedArray(4 * 128 * 128) }), set: () => true }) }) }) })
  afterAll(() => { vi.unstubAllGlobals() })
  const fly = (rounds: Command[][]) => { let s = launch(PICKET); const lines = new Set<string>(); for (const r of rounds) { const n = sail(s, r); s = n.ship; for (const x of PICKET_STAGE.onRound(s, n.cues)) lines.add(typeof x === 'string' ? x : x.line) } return { s, lines } }
  it('has a word for every part, up there and down here, somebody at every station, and eight words a line', () => {
    for (const p of SHIP_PARTS) expect(PARTS[p].name && PARTS[p].below && PARTS[p].gone).toBeTruthy()
    for (const id of Object.values(CREWED)) expect(INVENTED[id]).toBeDefined()
    for (const [k, l] of Object.entries(PICKET_STAGE.lines)) { expect(l.says.split(/\s+/).length, k).toBeLessThanOrEqual(8); expect(INVENTED[l.who], k).toBeDefined() }
  })
  it('says what it needs to by the end, and only lines it has', () => {
    const { s, lines } = fly([[], [{ do: 'raise', side: 'bow' }], [{ do: 'fire', at: 'relay' }, { do: 'fire', at: 'relay' }]])
    for (const line of lines) expect(PICKET_STAGE.lines[line], line).toBeDefined()
    expect([...lines]).toEqual(expect.arrayContaining(['fighters', 'run', 'broke', 'aim']))
    expect(PICKET_STAGE.goal(s).now).toBe('Round 4 of 5 · far, two steps to go')
  })
  it('shows what’s coming at each side, what a raised shield would hold, and which station it’d cost', () => {
    const s: Ship = { ...launch(PICKET), shield: { port: 10, bow: 4, starboard: 10 } }, none = () => {}
    const html = (given: Command[]) => { const ahead = lookAhead(s, given)!; return inCast(<Mine shown={s} after={ahead.ship} given={given} struck={null} plan={(from) => ahead.cues.find((c): c is Extract<ShipCue, { kind: 'taken' }> => c.kind === 'taken' && c.from === from)} choosing onRaise={none} onMend={none} onReroute={none} />) }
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
    expect(inCast(<Strip state={under} length={7} cancelled={false} cards={S.cards} />)).toContain('data-shells="true"')
    for (const u of under.mission.units) expect(castOf(under.mission)(u.id).name, u.id).toBeTruthy()
  })
})
