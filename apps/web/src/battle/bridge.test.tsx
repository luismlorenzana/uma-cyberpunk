// What the bridge is held to (docs/bridge.md). The Hangar's half is `hangar.test.ts`.
import { launch, lookAhead, MISSIONS, PICKET, PLAIN_STATS, prepare, sail, SHIP_PARTS, type Command, type Crewed, type Ship, type ShipCue, type StationStats } from '@cyber/rules/battle'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { aimAt, callsOf, Mine } from './Bridge'
import BRIDGE from './Bridge.tsx?raw'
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
  // Every station's number on the screen is the round's (docs/bridge.md, "Four stations" and "Who she is, by her stats").
  const FIT: Crewed = { helm: 'thruster', guns: 'launcher', shields: 'bulwark', engineering: 'deck' }, STRONG: StationStats = { guns: { ...PLAIN_STATS, power: 5 }, shields: { ...PLAIN_STATS, stamina: 5 }, engineering: { ...PLAIN_STATS, wit: 5 } }
  const CREWS: readonly [string, Crewed | undefined, StationStats | undefined][] = [['nobody in particular', undefined, undefined], ['each made for her station', FIT, undefined], ['the stats as well', FIT, STRONG], ['the stats alone', undefined, STRONG]]
  it.each(CREWS)('shows a raise and a reroute as the round makes them, with %s', (_, crew, stats) => {
    const s: Ship = { ...launch(PICKET, crew, [], stats), shield: { port: 10, bow: 4, starboard: 10 } }, none = () => {}, given: Command[] = [{ do: 'raise', side: 'bow' }, { do: 'reroute' }], ahead = lookAhead(s, given)!
    const html = inCast(<Mine shown={s} after={ahead.ship} given={given} struck={null} plan={(from) => ahead.cues.find((c): c is Extract<ShipCue, { kind: 'taken' }> => c.kind === 'taken' && c.from === from)} choosing onRaise={none} onMend={none} onReroute={none} />)
    // The round's own raise, with nothing of hers firing to take any of it off, and its own reroute.
    const raised = sail({ ...s, hp: { ...s.hp, guns: 0, tail: 0 } }, [{ do: 'raise', side: 'bow' }]).ship.shield.bow, more = sail(s, [{ do: 'reroute' }]).ship.power - sail(s, []).ship.power
    expect(html).toContain(`${raised}<em>+${raised - 4}</em>`)
    expect(html).toContain(`+${more} next`)
    expect(html).toContain(`Reroute: ${more} more Power`)
  })
  it.each(CREWS)('offers a second shot only while the first wouldn’t break it, as hard as the round hits, with %s', (_, crew, stats) => {
    const once: Command[] = [{ do: 'fire', at: 'relay' }], plain = launch(PICKET, crew, [], stats)
    for (const reach of [0, 1]) {
      const s: Ship = { ...plain, reach, power: 7 }, shot = sail(s, once).cues.find((c) => c.kind === 'shot')!
      if (shot.kind !== 'shot') throw new Error('no shot')
      // A part the first shot only just breaks, and one it only just doesn't.
      expect(aimAt({ ...s, hp: { ...s.hp, relay: shot.amount } }, once, 'relay')).toEqual([])
      expect(aimAt({ ...s, hp: { ...s.hp, relay: shot.amount + 1 } }, once, 'relay')).toEqual([...once, ...once])
    }
    // Where you'll be once you've closed in.
    const near = sail({ ...plain, reach: 1 }, once).cues.find((c) => c.kind === 'shot')!
    if (near.kind === 'shot') expect(aimAt({ ...plain, power: 7, hp: { ...plain.hp, relay: near.amount } }, [{ do: 'close' }, ...once], 'relay')).toEqual([{ do: 'close' }])
  })
  it('has the crew say their own lines about a round: landing first, then her name called or a save, then a break or a station lost', () => {
    const s = { ...launch(PICKET, undefined, [], undefined, { guns: { trueLove: true }, shields: { friend: true } }), hp: { ...launch(PICKET).hp, relay: 6 }, shield: { port: 10, bow: 0, starboard: 10 } }
    const round = sail(s, [{ do: 'call', station: 'guns' }, { do: 'fire', at: 'relay' }])
    expect(callsOf(round.cues, round.ship)).toEqual([['guns', 'together/1'], ['guns', 'break'], ['helm', 'part-lost/1']])
    const landed = { ...round.ship, over: { landed: true as const } }
    expect(callsOf([], landed)[0]).toEqual(['helm', 'win'])
  })
  it('plays the bridge’s own sounds, never the ground fight’s (docs/rpg/definition.md §15)', () => {
    const source = BRIDGE
    expect(source.match(/'(?:shot|hit|break|swing|step|charge|foe)\.[a-z]+'/g)).toBeNull()
    for (const name of ['ship.fire', 'ship.shield', 'ship.break', 'ship.alongside']) expect(source).toContain(`'${name}'`)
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
