// What every place is built with: a board from its mission's heights, crates that can be shot away, lamps, and a list of
// what to throw away afterwards. Boards are built like a stage, high at the back and low at the front (§6), so nobody
// stands behind a wall.
import { AdditiveBlending, BoxGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PointLight, Vector3, type Material, type Texture } from 'three'
import { batchStatic, type SceneLight } from '@luismlorenzana/uma-stage/look'
import { depthOf, heightAt, widthOf, type Ending, type GroundKind, type Mission, type State, type Tile, type Unit } from '@cyber/rules/battle'
import type { Sounds } from '../sound'
import { deck, glow, hazard, painted, skyline, stream, wall, warehouse } from './paint'
import type { Person } from './people'
import type { BoardView } from './scene'

export const LEVEL = 0.6
export const spot = (m: Mission, [x, z]: Tile, y = heightAt(m, [x, z]) * LEVEL) => new Vector3(x - (widthOf(m) - 1) / 2, y, z - (depthOf(m) - 1) / 2)

/** A mission's ground, and what it does at the moments only it has. */
export interface Place {
  root: Group
  crates: Map<string, Group>
  /** A wall somebody's put up: made when it's needed, and kept with the crates. */
  wall(id: string, at: Tile): Group
  light?: Partial<SceneLight>
  /** What it draws on its own floor, so nobody draws it twice. */
  own?: ReadonlySet<GroundKind>
  /** Flickers and drifts, by the scene's own time. */
  live(t: number): void
  /** Straight to how things stand: on opening, after a rewind, and at the end of every turn. */
  sync(state: State): void
  /** Anyone who isn't on her tile any more: gone, or standing somewhere the board doesn't have. */
  elsewhere?(state: State): { id: string; at: Vector3 | null }[]
  /** Who a unit that never walks is: a machine, a gate. */
  stands?(u: Unit): Person | null
  /** The ground changing, and something on it being set off. */
  changes?(view: BoardView, change: string): Promise<void>
  uses?(view: BoardView, what: string): Promise<void>
  /** A count that landed. */
  blow?(view: BoardView, sounds: Sounds): Promise<void>
  /** How it ended, shown before anybody says so. */
  ends?(view: BoardView, ending: Ending, sounds: Sounds): Promise<void>
  dispose(): void
}

/** One mesh a material, so a phone draws dozens of things and not hundreds. */
export function merge(g: Group) { g.traverse((o) => { if ((o as Mesh).isMesh) o.userData['static'] = true }); batchStatic(g) }

type Skin = Partial<ConstructorParameters<typeof MeshStandardMaterial>[0]>
export interface Ground {
  /** How far the floor runs past the board, in tiles. */
  pad: number
  /** The level of the floor behind the board. */
  behind: (x: number) => number
  /** Where there's no floor: a shaft, the water. */
  gap: (x: number, z: number) => boolean
  /** Tiles with nothing under them but walls. */
  shafts?: readonly Tile[]
}
/** How far the floor's edge drops. */
export const UNDER = -1.3

/** Materials, boxes, and a list of what to throw away afterwards. */
export function workshop() {
  const root = new Group(), still = new Group()
  const textures: Texture[] = [], materials: Material[] = []
  const lit = (map: Texture, more: Skin = {}) => { const k = new MeshStandardMaterial({ map, roughness: 0.82, metalness: 0.15, ...more }); textures.push(map); materials.push(k); return k }
  const plain = (color: string, more: Skin = {}) => { const k = new MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.25, ...more }); materials.push(k); return k }
  const bright = (color: string) => { const k = new MeshBasicMaterial({ color, toneMapped: false }); materials.push(k); return k }
  const box = (w: number, h: number, d: number, mat: Material, x: number, y: number, z: number, to: Group = still) => {
    const b = new Mesh(new BoxGeometry(w, h, d), mat)
    b.position.set(x, y, z); b.castShadow = b.receiveShadow = true
    to.add(b)
    return b
  }
  const steel = plain('#64778c'), rust = plain('#8a4b34'), dark = plain('#1d2734'), yellow = plain('#c98f2b')
  return {
    root, still, textures, materials, lit, plain, bright, box, steel, rust, dark, yellow,
    /** Once everything that never moves is in `still`. */
    set() { root.add(still); merge(still) },
    dispose() {
      root.traverse((o) => { if ((o as Mesh).isMesh) (o as Mesh).geometry.dispose() })
      materials.forEach((k) => k.dispose()); textures.forEach((t) => t.dispose())
    },
  }
}
export function builder(m: Mission) {
  const shop = workshop(), { root, still, textures, materials, lit, plain, bright, box, dark, steel } = shop
  const w = widthOf(m), d = depthOf(m)

  function ground({ pad, behind, gap, shafts = [] }: Ground) {
    const floors = [1, 2, 3, 4].map((n) => lit(deck(n))), ledges = [1, 2, 3].map((n) => lit(deck(n, true))), walls = [1, 2, 3].map((n) => lit(wall(n)))
    const edge = lit(hazard(), { emissive: '#d9a02c', emissiveIntensity: 0.08 }), roll = stream(41)
    const any = <T,>(all: readonly T[]) => all[Math.floor(roll() * all.length)]!
    const flat = (at: Vector3, mat: Material, deep = 1) => { const p = new Mesh(new PlaneGeometry(1, deep), mat); p.rotation.x = -Math.PI / 2; p.position.copy(at); p.receiveShadow = true; still.add(p) }
    const side = (x: number, y0: number, y1: number, z: number, turn: number) => {
      const p = new Mesh(new PlaneGeometry(1, y1 - y0), any(walls))
      p.position.set(x, (y0 + y1) / 2, z); p.rotation.y = turn; p.receiveShadow = true
      still.add(p)
    }
    const level = (x: number, z: number) => (z < 0 ? behind(x) : x >= 0 && x < w ? heightAt(m, [x, z]) : 0)
    for (let z = -pad; z < d; z += 1) for (let x = -pad; x < w + pad; x += 1) {
      if (gap(x, z)) continue
      const inside = x >= 0 && z >= 0 && x < w, h = level(x, z), at = new Vector3(x - (w - 1) / 2, h * LEVEL, z - (d - 1) / 2)
      if (shafts.some(([sx, sz]) => sx === x && sz === z)) { for (const [dx, turn] of [[0.5, -Math.PI / 2], [-0.5, Math.PI / 2]] as const) side(at.x + dx, UNDER, 0, at.z, turn); side(at.x, UNDER, 0, at.z - 0.5, 0); continue }
      flat(at, h ? any(ledges) : any(floors))
      const near = z + 1 < d && !gap(x, z + 1) ? level(x, z + 1) : UNDER / LEVEL
      if (near < h) side(at.x, near * LEVEL, at.y, at.z + 0.5, 0)
      if (inside && h) {
        if (x + 1 < w && heightAt(m, [x + 1, z]) < h) side(at.x + 0.5, 0, at.y, at.z, Math.PI / 2)
        if (x > 0 && heightAt(m, [x - 1, z]) < h) side(at.x - 0.5, 0, at.y, at.z, -Math.PI / 2)
        if (near < h) flat(new Vector3(at.x, at.y + 0.004, at.z + 0.43), edge, 0.13)
      } else if (near < 0 && h === 0) flat(new Vector3(at.x, 0.004, at.z + 0.4), edge, 0.2)
      // Where the floor stops at the water on either side.
      if (!h && gap(x - 1, z)) side(at.x - 0.5, UNDER, 0, at.z, -Math.PI / 2)
      if (!h && gap(x + 1, z)) side(at.x + 0.5, UNDER, 0, at.z, Math.PI / 2)
    }
  }
  /** What's past the board: a building with its windows on, the water, and the far shore. */
  function backdrop(seed: number, wide: number, x: number) {
    const front = lit(warehouse(seed), { emissiveMap: warehouse(seed), emissive: '#ffffff', emissiveIntensity: 0.5 }), z = -(d - 1) / 2
    const house = new Mesh(new PlaneGeometry(wide, 5.2), front)
    house.position.set(x, 2.5, z - 3.6); house.receiveShadow = true; still.add(house)
    box(wide + 0.4, 0.25, 0.7, plain('#2b3a4e'), x, 5.15, z - 3.4)
    const shore = new MeshBasicMaterial({ map: skyline(seed - 4), transparent: true, fog: false }); textures.push(shore.map!); materials.push(shore)
    const far = new Mesh(new PlaneGeometry(64, 16), shore)
    far.position.set(-6, 5.5, -26); still.add(far)
    const sea = new Mesh(new PlaneGeometry(90, 60), plain('#0d1a2a', { roughness: 0.25, metalness: 0.6 })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, UNDER - 0.5, 0); still.add(sea)
  }
  /** Cover that can be shot away. */
  const all = new Map<string, Group>()
  const slab = plain('#8fd7e8', { emissive: '#59d9f0', emissiveIntensity: 0.25 })
  function putWall(id: string, at: Tile): Group {
    const g = new Group(); box(0.92, 0.78, 0.2, slab, 0, 0.39, 0, g); box(0.2, 0.86, 0.3, dark, -0.4, 0.43, 0, g); box(0.2, 0.86, 0.3, dark, 0.4, 0.43, 0, g)
    g.position.copy(spot(m, at)); all.set(id, g); root.add(g)
    return g
  }
  /** A barrel of oil or a water main: a shape of their own, so nobody takes one for a crate. */
  function hold(g: Group, what: 'oil' | 'water') {
    const round = (r: number, h: number, mat: Material, y: number, lie = false) => { const c = new Mesh(new CylinderGeometry(r, r, h, 12), mat); c.position.y = y; if (lie) c.rotation.z = Math.PI / 2; c.castShadow = c.receiveShadow = true; g.add(c) }
    if (what === 'oil') { round(0.32, 0.74, plain('#b0532a'), 0.37); round(0.34, 0.06, dark, 0.2); round(0.34, 0.06, dark, 0.54); round(0.1, 0.05, bright('#ffd666'), 0.77); return }
    round(0.2, 0.96, plain('#3f7f9c', { metalness: 0.5 }), 0.34, true); round(0.26, 0.1, steel, 0.34, true); box(0.12, 0.34, 0.12, steel, 0, 0.6, 0, g); box(0.36, 0.06, 0.36, bright('#7fd8ea'), 0, 0.78, 0, g)
  }
  function crates(): Map<string, Group> {
    const planks = lit(painted(32, 32, (r) => { r(0, 0, 32, 32, '#2f6b74'); for (let y = 0; y < 32; y += 8) { r(0, y, 32, 1, '#4d97a0'); r(0, y + 7, 32, 1, '#1a3f46') } r(0, 0, 3, 32, '#265861'); r(29, 0, 3, 32, '#1e4a52'); r(11, 11, 10, 9, '#d9e6e4'); r(13, 13, 6, 1, '#2f6b74'); r(13, 16, 4, 1, '#2f6b74') }))
    for (const c of m.cover) {
      const g = new Group()
      if (c.holds) hold(g, c.holds); else { box(0.82, 0.62, 0.72, planks, 0, 0.31, 0, g); box(0.86, 0.07, 0.76, dark, 0, 0.64, 0, g) }
      g.position.copy(spot(m, c.at)); all.set(c.id, g); root.add(g)
    }
    return all
  }
  /** Whatever's worth a detour, in a case with a light on it, until somebody has it. */
  function cases() {
    const gold = plain('#d7b24a'), latch = bright('#fff6c8'), all = (m.prizes ?? []).map((p) => {
      const g = new Group()
      box(0.5, 0.26, 0.34, gold, 0, 0.13, 0, g); box(0.52, 0.04, 0.36, dark, 0, 0.18, 0, g); box(0.1, 0.08, 0.02, latch, 0, 0.16, 0.18, g)
      const halo = new Mesh(new PlaneGeometry(1.2, 1.2), new MeshBasicMaterial({ map: glow('#ffd666'), transparent: true, blending: AdditiveBlending, depthWrite: false, opacity: 0.5, toneMapped: false }))
      halo.position.set(0, 0.25, 0.05); g.add(halo); g.position.copy(spot(m, p.at)); root.add(g)
      return { id: p.id, g, halo: halo.material }
    })
    return {
      live(t: number) { for (const c of all) c.halo.opacity = 0.4 + Math.sin(t * 2.4) * 0.15 },
      sync(state: State) { for (const c of all) c.g.visible = !state.found.includes(c.id) },
      dispose() { for (const c of all) { c.halo.map?.dispose(); c.halo.dispose() } },
    }
  }
  const lamp = (x: number, z: number, colour: string, power: number, high: number) => {
    const post = new Group()
    box(0.09, high, 0.09, dark, 0, high / 2, 0, post); box(0.5, 0.08, 0.16, dark, 0.18, high, 0, post)
    const head = new Mesh(new BoxGeometry(0.34, 0.06, 0.12), bright(colour)); head.position.set(0.24, high - 0.06, 0); post.add(head)
    const l = new PointLight(colour, power, 9, 1.7); l.position.set(0.24, high - 0.3, 0.1); post.add(l)
    const halo = new Mesh(new PlaneGeometry(2.2, 2.2), new MeshBasicMaterial({ map: glow(colour), transparent: true, blending: AdditiveBlending, depthWrite: false, opacity: 0.5, toneMapped: false }))
    halo.position.set(0.24, high - 0.1, 0.1); post.add(halo)
    materials.push(halo.material); textures.push(halo.material.map!)
    post.position.set(x, 0, z); root.add(post)
    return { l, halo: halo.material }
  }
  return { ...shop, ground, backdrop, crates, cases, wall: putWall, lamp, wide: w, deep: d }
}
