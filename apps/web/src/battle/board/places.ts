// Where a fight is (docs/foes.md, "Every place as itself"): one of the five systems' home, capital, Reach or node, or the Concord. A
// board's the same wherever it's fought; what stands round it, the light and the colour are the place's. The places go by id, as the
// canon's `games/cyberpunk/homes.md` has them: their names are the pack's, and nothing here says one.
import type { Material } from 'three'
import type { Mission } from '@cyber/rules/battle'
import type { SceneLight } from '@luismlorenzana/uma-stage/look'
import type { builder } from './builder'

export type System = 'arclight' | 'nacre' | 'cindervale' | 'far-meridian' | 'virelai'
export const SYSTEMS: readonly System[] = ['arclight', 'nacre', 'cindervale', 'far-meridian', 'virelai']
/** Act I is at home, Act II at the capital, Act III in the Reach, and Act IV at the node; the inner Queens are in the Concord. */
export type Kind = 'home' | 'capital' | 'reach' | 'node' | 'concord' | 'hush'

export interface Look {
  light: Partial<SceneLight>
  /** The warm lamp, and the court's own colour. */
  lamps: readonly [warm: string, court: string]
  wall: string
  /** What stands round the board: what the occupation takes there (the canon's homes page). */
  props: 'trams' | 'boats' | 'furnaces' | 'berths' | 'gardens' | 'concord'
  kind: Kind
}
const sky = (stops: readonly [string, string, string, string], fog: string, rim: string, density = 0.012): Partial<SceneLight> => ({ sky: [...stops], fog: { colour: fog, density }, rim: { strength: 0.95, dir: [-0.6, 0.8], colour: rim } })
/** Each system's court colour, its walls, and what its occupation takes. */
const OWN: Readonly<Record<System, { court: string; wall: string; props: Look['props']; reach: readonly [string, string, string, string] }>> = {
  arclight: { court: '#5ee6ff', wall: '#4f6b7c', props: 'trams', reach: ['#020a10', '#06283a', '#0e5a70', '#7ae0f0'] },
  nacre: { court: '#b48cff', wall: '#3a4a6a', props: 'boats', reach: ['#06041a', '#1a1040', '#3a2a70', '#a08ad8'] },
  cindervale: { court: '#ff9a3c', wall: '#7a4a3a', props: 'furnaces', reach: ['#100402', '#3a1006', '#6a2a10', '#c07040'] },
  'far-meridian': { court: '#ffd25a', wall: '#6a6450', props: 'berths', reach: ['#0e0a02', '#3a2a08', '#7a6020', '#f0d080'] },
  virelai: { court: '#ff5ad2', wall: '#4a6a4a', props: 'gardens', reach: ['#0a0210', '#2a0a30', '#5a1a5a', '#e080c0'] },
}
/** The light of each kind of place, before the system's own colour. */
const KIND: Readonly<Record<Exclude<Kind, 'reach'>, { sky: readonly [string, string, string, string]; fog: string; warm: string }>> = {
  home: { sky: ['#0a0712', '#1d1530', '#43305a', '#8a5a63'], fog: '#1c1830', warm: '#ffb765' },
  capital: { sky: ['#0a0712', '#241634', '#5a3050', '#b06a5a'], fog: '#22182c', warm: '#ffcf83' },
  node: { sky: ['#030308', '#0e0a1e', '#251a42', '#4a3070'], fog: '#0e0a1e', warm: '#d3a8ff' },
  concord: { sky: ['#0a0a12', '#22223a', '#4a4a6a', '#a0a0c0'], fog: '#1a1a2a', warm: '#fff0c8' },
  // Where the outer Queens' bodies sleep: still, cold and nearly dark.
  hush: { sky: ['#020204', '#07070d', '#12121c', '#3a3c52'], fog: '#06060a', warm: '#9aa4d0' },
}

/** Every place there is: `arclight/home` and the rest, and `halcyon/concord`. */
export const PLACES: Readonly<Record<string, Look>> = Object.fromEntries([
  ...SYSTEMS.flatMap((system) => (['home', 'capital', 'reach', 'node'] as const).map((kind): [string, Look] => {
    const own = OWN[system], k = kind === 'reach' ? { sky: own.reach, fog: own.reach[1], warm: '#ffe0b8' } : KIND[kind]
    return [`${system}/${kind}`, { light: sky(k.sky, k.fog, own.court, kind === 'reach' ? 0.016 : 0.012), lamps: [k.warm, own.court], wall: own.wall, props: own.props, kind }]
  })),
  ['halcyon/concord', { light: sky(KIND.concord.sky, KIND.concord.fog, '#fff0c8'), lamps: [KIND.concord.warm, '#c8d8ff'], wall: '#8a8aa0', props: 'concord', kind: 'concord' }],
  ['the-hush', { light: sky(KIND.hush.sky, KIND.hush.fog, '#5a6488', 0.02), lamps: [KIND.hush.warm, '#4a5070'], wall: '#2a2a36', props: 'concord', kind: 'hush' }],
])

/** Which kind of place a board is fought in: by its Mark, the act it's fought in, and a Queen by which of her people she is. */
export function kindOf(m: Pick<Mission, 'id' | 'mark'>): Kind {
  if (m.id.startsWith('queen-')) return m.id.endsWith('-inner') ? 'concord' : 'node'
  if (m.id.startsWith('hush-')) return 'hush'
  return m.id.startsWith('capital-') ? 'capital' : m.mark === 3 ? 'reach' : 'home'
}
/** The place a board's fought in: a capital's and a Queen's are their own, and every other board is wherever the story's fighting it.
 * Outside the story it's the first release's system. */
export function placeOf(m: Pick<Mission, 'id' | 'mark'>, system?: string): string {
  const kind = kindOf(m)
  if (kind === 'concord') return 'halcyon/concord'
  if (kind === 'hush') return 'the-hush'
  const own = SYSTEMS.find((s) => m.id.startsWith(`capital-${s}`) || m.id.startsWith(`queen-${s}-`)) ?? SYSTEMS.find((s) => s === system) ?? 'arclight'
  return `${own}/${kind}`
}

type Builder = ReturnType<typeof builder>
/** What stands round the board, outside its tiles: the place's own things, in its own colours. Most of it's behind the board, where
 * the camera looks, on the floor behind its back row (`floor` high). */
export function dress(b: Builder, look: Look, floor: number): void {
  const { box: put, plain, bright, dark, steel, wide: w, deep: d } = b, side = (w - 1) / 2, back = -(d - 1) / 2
  /** A box behind the board, standing on its floor. */
  const box = (bw: number, bh: number, bd: number, mat: Material, x: number, y: number, z: number) => put(bw, bh, bd, mat, x, y + floor, z)
  const court = bright(look.lamps[1]), warm = bright(look.lamps[0]), glass = plain(look.lamps[1], { emissive: look.lamps[1], emissiveIntensity: 0.35, transparent: true, opacity: 0.55 })
  const post = (x: number, z: number, h: number) => { box(0.18, h, 0.18, dark, x, h / 2, z); box(0.34, 0.08, 0.34, court, x, h + 0.04, z) }
  if (look.props === 'trams') {
    // A tram stopped on its rails right across the back, its windows lit, and the poles that carry its line.
    const z = back - 1.7
    for (const dz of [-0.35, 0.35]) box(w + 8, 0.05, 0.08, steel, 0, 0.03, z + dz)
    box(4.2, 1.3, 1.2, plain('#2a3a4a'), -1.5, 0.7, z); for (let i = 0; i < 5; i += 1) box(0.55, 0.36, 0.02, warm, -3.1 + i * 0.8, 0.9, z + 0.61)
    for (const x of [-side - 1, side + 1]) post(x, z + 0.8, 3.4)
  }
  if (look.props === 'boats') {
    // A channel right across the back, two boats moored in it, and buoys with the court's light.
    const water = plain('#1a2a4a', { roughness: 0.2, metalness: 0.7, transparent: true, opacity: 0.85 }), z = back - 2
    box(w + 8, 0.05, 2, water, 0, 0.02, z)
    for (const x of [-2.6, 2.2]) { box(2.6, 0.5, 0.9, plain('#5a4a3a'), x, 0.25, z); box(0.8, 0.4, 0.5, plain('#c8c0b0'), x + 0.4, 0.65, z) }
    for (const x of [-side - 0.6, -0.2, side + 0.6]) box(0.3, 0.3, 0.3, court, x, 0.15, z + 0.7)
  }
  if (look.props === 'furnaces') {
    // Two stacks behind, glowing at the top, and the vents at their feet.
    for (const x of [-side + 1, side - 1]) { box(1.1, 4.6, 1.1, plain('#3a2a24'), x, 2.3, back - 2.4); box(1.2, 0.3, 1.2, court, x, 4.7, back - 2.4); box(0.9, 0.12, 0.5, warm, x, 0.06, back - 1.5) }
  }
  if (look.props === 'berths') {
    // The corridor's arches behind, and the cargo pods waiting in their berths under them.
    for (const x of [-side + 0.5, 0, side - 0.5]) { box(0.3, 3.2, 0.3, steel, x - 1, 1.6, back - 1.8); box(0.3, 3.2, 0.3, steel, x + 1, 1.6, back - 1.8); box(2.3, 0.3, 0.4, court, x, 3.3, back - 1.8); box(1.2, 0.9, 1, plain('#6a5a3a'), x, 0.45, back - 2.1) }
  }
  if (look.props === 'gardens') {
    // Raised beds along the back, and a lift tower with its cage stopped halfway.
    const leaf = plain('#2f6a3a', { roughness: 0.9 })
    for (let x = -side; x <= side - 1; x += 2.2) { box(1.6, 0.6, 0.9, plain('#5a4a3a'), x, 0.3, back - 1.6); box(1.4, 0.7, 0.7, leaf, x, 0.9, back - 1.6) }
    for (const x of [side - 0.2, side + 1.4]) box(0.16, 5, 0.16, dark, x, 2.5, back - 2.6)
    box(1.4, 1, 1, glass, side + 0.6, 2.6, back - 2.6); box(1.8, 0.1, 0.2, court, side + 0.6, 5, back - 2.6)
  }
  if (look.props === 'concord') {
    // Columns along the back, and the dais between them with its light.
    const stone = plain('#c8c4d0', { roughness: 0.5 })
    for (let x = -side; x <= side; x += 2) { box(0.5, 3.4, 0.5, stone, x, 1.7, back - 1.4); box(0.7, 0.2, 0.7, warm, x, 3.5, back - 1.4) }
    box(w + 2, 0.4, 1.4, stone, 0, 0.2, back - 2.6); box(w - 2, 0.1, 0.2, court, 0, 0.45, back - 2)
  }
  // Wherever it is, the kind of place says something too: a capital's banners, a Reach's shards, a node's anchor.
  if (look.kind === 'capital') for (const x of [-side + 0.5, side - 0.5]) { box(0.06, 2.2, 0.9, glass, x, 2.6, back - 3.2); box(0.1, 0.1, 1, court, x, 3.75, back - 3.2) }
  if (look.kind === 'reach') for (const [x, z, h] of [[-side + 0.6, back - 2.8, 1.6], [side - 1, back - 3, 2.2], [0.6, back - 3.2, 1.1]] as const) box(0.4, h, 0.4, glass, x, h / 2, z).rotation.set(0.2, 0.6, 0.15)
  if (look.kind === 'node') { box(0.8, 7, 0.8, dark, 0, 3.5, back - 5); box(1.2, 0.4, 1.2, court, 0, 7.1, back - 5) }
}
/** How a board looks wherever it's being fought. */
export const lookOf = (m: Pick<Mission, 'id' | 'mark'>, system?: string): Look => PLACES[placeOf(m, system)]!
