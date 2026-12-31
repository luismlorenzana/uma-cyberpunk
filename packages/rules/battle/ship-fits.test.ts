// What the ship brings to a sortie (docs/ship.md, "The ship's stores"): the fits bought for the bridge, wear not yet mended, and half
// rations, each as the page says, and no one order wins with all of them.
import { describe, expect, it } from 'vitest'
import { FITS, FLANKS, launch, PICKET, raisedOf, refused, reroutedOf, sail, SHIP, SHIP_PARTS, STATIONS, WARSHIPS, type Aboard, type Command, type Ship } from './index'

describe('what the ship brings', () => {
  it('plating makes a raise go 2 further and 2 higher, armour adds to the hull, and a condenser to what a reroute finds', () => {
    expect(raisedOf(launch(PICKET, undefined, ['plating']), 10) - raisedOf(launch(PICKET), 10)).toBe(FITS.plating)
    expect(launch(PICKET, undefined, ['plating']).shield).toEqual(launch(PICKET).shield)
    expect(launch(PICKET, undefined, ['armour']).hull).toBe(SHIP.hull + FITS.armour)
    expect(reroutedOf(launch(PICKET, undefined, ['condenser'])) - reroutedOf(launch(PICKET))).toBe(FITS.condenser)
  })
  it('takes 4 off the hull for each point of wear, never below 20, and a Power off the first round on half rations', () => {
    expect([1, 2, 5].map((n) => launch(PICKET, undefined, Array.from({ length: n }, () => 'worn' as const)).hull)).toEqual([SHIP.hull - FITS.worn, SHIP.hull - 2 * FITS.worn, FITS.wornFloor])
    const lean = launch(PICKET, undefined, ['lean'])
    expect([lean.power, sail(lean, []).ship.power]).toEqual([SHIP.power - 1, SHIP.power])
  })
  it('lets no one order win with every fit bought, under the picket or a keel ship: every order there is, given every round', () => {
    const fill = (s: Ship, want: Command[]) => want.reduce<Command[]>((have, c) => (refused(s, [...have, c]) ? have : [...have, c]), [])
    const fire = (s: Ship): Command[] => { const at = SHIP_PARTS.find((p) => s.hp[p] > 0); return at ? [{ do: 'fire', at }, { do: 'fire', at }] : [] }
    const all: Aboard[] = ['plating', 'armour', 'condenser']
    // Each of the eight alone (docs/ship.md, "What the ship buys"): turn, close, fire, flak, raise, mend, reroute and call, and close with fire.
    const each: ((s: Ship) => Command[])[] = [
      () => [], (s) => fill(s, [{ do: 'close' }]), (s) => fill(s, fire(s)), (s) => fill(s, FLANKS.map((side) => ({ do: 'raise', side }) as Command)), (s) => fill(s, [{ do: 'close' }, ...fire(s)]),
      (s) => fill(s, FLANKS.filter((f) => f !== s.showing).slice(0, 1).map((to) => ({ do: 'turn', to }) as Command)), (s) => fill(s, [{ do: 'flak' }]),
      (s) => fill(s, STATIONS.map((station) => ({ do: 'mend', station }) as Command)), (s) => fill(s, [{ do: 'reroute' }]), (s) => fill(s, STATIONS.map((station) => ({ do: 'call', station }) as Command)),
    ]
    for (const w of [PICKET, ...WARSHIPS]) for (const p of each) {
      let s = launch(w, undefined, all)
      while (!s.over) s = sail(s, p(s)).ship
      expect(s.over, w.id).toMatchObject({ landed: false })
    }
  })
})
