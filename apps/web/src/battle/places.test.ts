// Every place as itself (docs/foes.md): each system's home, capital, Reach and node, and the Concord, each dressed as its own, and
// every board built as each place it can be fought in. There's no yard that isn't somewhere.
import { MIRRORED_LIFT, MISSIONS } from '@cyber/rules/battle'
import { Mesh } from 'three'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { kindOf, lookOf, PLACES, placeOf, SYSTEMS } from './board/places'
import { STAGINGS } from './staging'

// jsdom has no 2D canvas, so the textures are painted on one that only takes the strokes.
beforeAll(() => {
  const pen: unknown = new Proxy({}, { get: (_, k) => (k === 'canvas' ? document.createElement('canvas') : k === 'measureText' ? () => ({ width: 1 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => pen as CanvasRenderingContext2D)
})
afterAll(() => { vi.restoreAllMocks() })

describe('the places', () => {
  it('are every system’s home, capital, Reach and node, and the Concord, and no two look the same', () => {
    expect(Object.keys(PLACES).sort()).toEqual([...SYSTEMS.flatMap((s) => ['capital', 'home', 'node', 'reach'].map((k) => `${s}/${k}`)), 'halcyon/concord', 'the-hush'].sort())
    const looks = Object.values(PLACES).map((l) => JSON.stringify([l.light, l.lamps, l.props, l.kind]))
    expect(new Set(looks).size).toBe(looks.length)
    // A system's four share its colour and what its occupation takes; the kind of place changes the light.
    for (const s of SYSTEMS) expect(new Set(['home', 'capital', 'reach', 'node'].map((k) => PLACES[`${s}/${k}`]!.props)).size).toBe(1)
  })
  it('each board’s is the act it’s fought in: a capital and a Queen their own, and every other wherever the story fights it', () => {
    expect([kindOf(MISSIONS['the-sweep']!), kindOf(MISSIONS['lieutenant-nacre-outer']!), kindOf(MISSIONS['the-approach']!), kindOf(MISSIONS['herald-virelai-inner-1']!)]).toEqual(['home', 'home', 'reach', 'reach'])
    expect([placeOf(MISSIONS['capital-nacre']!, 'virelai'), placeOf(MISSIONS['queen-cindervale-outer']!), placeOf(MISSIONS['queen-nacre-inner']!), placeOf(MISSIONS['hush-nacre']!, 'virelai')]).toEqual(['nacre/capital', 'cindervale/node', 'halcyon/concord', 'the-hush'])
    expect([placeOf(MISSIONS['the-roofs']!, 'far-meridian'), placeOf(MISSIONS['the-gate']!, 'virelai'), placeOf(MISSIONS['the-relay']!)]).toEqual(['far-meridian/home', 'virelai/reach', 'arclight/home'])
  })
})

describe('a hall half in the dark (docs/foes.md, the unlit way’s Lieutenant)', () => {
  it('is dressed with half its floor in shadow, and no other board is', () => {
    const shaded = (id: string) => { const place = STAGINGS[id]!.build(MISSIONS[id]!, 'virelai'); let dim = false; place.root.traverse((o) => { if (o.name === 'shade') dim = true }); place.dispose(); return dim }
    expect(shaded('lieutenant-virelai-inner')).toBe(true)
    expect(shaded('lieutenant-virelai-outer')).toBe(false)
  })
})

describe.each(Object.keys(STAGINGS).filter((id) => MISSIONS[id]))('%s', (id) => {
  const m = MISSIONS[id]!, kind = kindOf(m), own = kind === 'capital' || kind === 'node' || kind === 'concord' || kind === 'hush'
  it(own ? 'is built as its own place' : 'is built as every system’s place it can be fought in', () => {
    for (const system of own ? [undefined] : SYSTEMS) {
      const place = STAGINGS[id]!.build(m, system)
      let meshes = 0
      place.root.traverse((o) => { if ((o as Mesh).isMesh) meshes += 1 })
      expect(meshes, `${id} at ${system}`).toBeGreaterThan(0)
      // The yard's are lit as the place is; the three of the opening have their own.
      // The yard's are lit as the place is, and so is the opening, as her home (definition §5); shift change and the dry lock have their own.
      if (!['shift-change', 'dry-lock'].includes(id)) expect(place.light, `${id} at ${system}`).toEqual(lookOf(m, system).light)
      place.dispose()
    }
  })
})

describe('her opening', () => {
  it('is lit as her home, and a later one is the port turned over with the lift', () => {
    const plain = STAGINGS['last-lift']!.build(MISSIONS['last-lift']!), turned = STAGINGS['last-lift']!.build(MIRRORED_LIFT, 'nacre')
    expect([plain.root.scale.x, turned.root.scale.x]).toEqual([1, -1])
    expect(turned.light).toEqual(lookOf(MISSIONS['last-lift']!, 'nacre').light)
    plain.dispose(); turned.dispose()
  })
})
