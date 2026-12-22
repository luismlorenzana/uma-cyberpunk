// The last lift's port at night: the board itself, and everything round it that makes it a place. Built like a stage, high
// at the back and low at the front (§6), so nobody stands behind a wall.
import { AdditiveBlending, BoxGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PointLight, Vector3, type Material, type Texture } from 'three'
import { batchStatic } from '@luismlorenzana/uma-stage/look'
import { depthOf, heightAt, widthOf, type Mission, type Tile } from '@cyber/rpg'
import { deck, glow, hazard, painted, skyline, stream, wall, warehouse } from './paint'

export const LEVEL = 0.6
export const spot = (m: Mission, [x, z]: Tile, y = heightAt(m, [x, z]) * LEVEL) => new Vector3(x - (widthOf(m) - 1) / 2, y, z - (depthOf(m) - 1) / 2)

export interface Port {
  root: Group
  lift: Group
  crates: Map<string, Group>
  /** Flickers and drifts, by the scene's own time. */
  live(t: number): void
  dispose(): void
}

/** One mesh a material, so a phone draws dozens of things and not hundreds. */
export function merge(g: Group) { g.traverse((o) => { if ((o as Mesh).isMesh) o.userData['static'] = true }); batchStatic(g) }

export function buildPort(m: Mission): Port {
  const root = new Group(), still = new Group()
  const textures: Texture[] = [], materials: Material[] = []
  const lit = (map: Texture, more: Partial<ConstructorParameters<typeof MeshStandardMaterial>[0]> = {}) => { const k = new MeshStandardMaterial({ map, roughness: 0.82, metalness: 0.15, ...more }); textures.push(map); materials.push(k); return k }
  const plain = (color: string, more: Partial<ConstructorParameters<typeof MeshStandardMaterial>[0]> = {}) => { const k = new MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.25, ...more }); materials.push(k); return k }
  const bright = (color: string) => { const k = new MeshBasicMaterial({ color, toneMapped: false }); materials.push(k); return k }
  const box = (w: number, h: number, d: number, mat: Material, x: number, y: number, z: number, to: Group = still) => {
    const b = new Mesh(new BoxGeometry(w, h, d), mat)
    b.position.set(x, y, z); b.castShadow = b.receiveShadow = true
    to.add(b)
    return b
  }

  // --- The board
  const floors = [1, 2, 3, 4].map((n) => lit(deck(n))), ledges = [1, 2, 3].map((n) => lit(deck(n, true))), walls = [1, 2, 3].map((n) => lit(wall(n)))
  const edge = lit(hazard(), { emissive: '#d9a02c', emissiveIntensity: 0.08 })
  const w = widthOf(m), d = depthOf(m), roll = stream(41)
  const any = <T,>(all: readonly T[]) => all[Math.floor(roll() * all.length)]!
  const top = (at: Vector3, mat: Material) => { const p = new Mesh(new PlaneGeometry(1, 1), mat); p.rotation.x = -Math.PI / 2; p.position.copy(at); p.receiveShadow = true; still.add(p) }
  const side = (x: number, y0: number, y1: number, z: number, turn: number) => {
    const p = new Mesh(new PlaneGeometry(1, y1 - y0), any(walls))
    p.position.set(x, (y0 + y1) / 2, z); p.rotation.y = turn; p.receiveShadow = true
    still.add(p)
  }
  const PAD = 5, under = -1.3, shaft = m.blocked[0]!
  for (let z = -PAD; z < d; z += 1) for (let x = -PAD; x < w + PAD; x += 1) {
    const inside = x >= 0 && z >= 0 && x < w, h = inside ? heightAt(m, [x, z]) : z < 0 && x >= 1 && x <= 6 ? 1 : 0
    const at = new Vector3(x - (w - 1) / 2, h * LEVEL, z - (d - 1) / 2)
    // Past the board's left edge the shaft drops away.
    if (x < 0 && x >= -2 && z >= 1 && z <= 3) continue
    // The lift runs in a shaft of its own, so there's nothing under it but the walls.
    if (x === shaft[0] && z === shaft[1]) { for (const [dx, turn] of [[0.5, -Math.PI / 2], [-0.5, Math.PI / 2]] as const) side(at.x + dx, under, 0, at.z, turn); side(at.x, under, 0, at.z - 0.5, 0); continue }
    top(at, h ? any(ledges) : any(floors))
    const near = z + 1 < d ? (z + 1 >= 0 && inside ? heightAt(m, [x, z + 1]) : z + 1 < 0 && x >= 1 && x <= 6 ? 1 : 0) : under / LEVEL
    if (near < h) side(at.x, near * LEVEL, at.y, at.z + 0.5, 0)
    if (inside && h) {
      if (x + 1 < w && heightAt(m, [x + 1, z]) < h) side(at.x + 0.5, 0, at.y, at.z, Math.PI / 2)
      if (x > 0 && heightAt(m, [x - 1, z]) < h) side(at.x - 0.5, 0, at.y, at.z, -Math.PI / 2)
      const strip = new Mesh(new PlaneGeometry(1, 0.13), edge)
      strip.rotation.x = -Math.PI / 2; strip.position.set(at.x, at.y + 0.004, at.z + 0.43); still.add(strip)
    }
    if (z === d - 1) { const strip = new Mesh(new PlaneGeometry(1, 0.2), edge); strip.rotation.x = -Math.PI / 2; strip.position.set(at.x, 0.004, at.z + 0.4); still.add(strip) }
  }

  // --- Behind it: the warehouse, its sign, the water and the far shore
  const front = lit(warehouse(9), { emissiveMap: warehouse(9), emissive: '#ffffff', emissiveIntensity: 0.5 })
  const house = new Mesh(new PlaneGeometry(15, 5.2), front)
  house.position.set(1.2, 2.5, -(d - 1) / 2 - 3.6); house.receiveShadow = true; still.add(house)
  box(15.4, 0.25, 0.7, plain('#2b3a4e'), 1.2, 5.15, -(d - 1) / 2 - 3.4)
  const shore = new MeshBasicMaterial({ map: skyline(5), transparent: true, fog: false }); textures.push(shore.map!); materials.push(shore)
  const far = new Mesh(new PlaneGeometry(64, 16), shore)
  far.position.set(-6, 5.5, -26); still.add(far)
  const water = plain('#0d1a2a', { roughness: 0.25, metalness: 0.6 })
  const sea = new Mesh(new PlaneGeometry(90, 60), water); sea.rotation.x = -Math.PI / 2; sea.position.set(0, under - 0.5, 0); still.add(sea)

  // --- Pipes, bollards, crates that aren't part of the board
  const steel = plain('#64778c'), rust = plain('#8a4b34'), dark = plain('#1d2734'), yellow = plain('#c98f2b')
  for (const x of [5.1, 5.45]) box(0.16, 0.16, 7, x > 5.2 ? rust : steel, x, 0.1, -0.6)
  box(1.5, 0.9, 1.1, rust, 6, 0.45, -1.9); box(1.3, 0.8, 1, plain('#2f6b74'), 6.1, 1.3, -1.9); box(1.2, 0.8, 1.1, yellow, 7.5, 0.4, 0.4)
  for (const x of [-3.6, 4.1, 6.6]) { box(0.26, 0.42, 0.26, dark, x, 0.2, (d - 1) / 2 + 0.2); box(0.34, 0.1, 0.34, yellow, x, 0.42, (d - 1) / 2 + 0.2) }

  // --- The lift's shaft: rails, a gantry, a red lamp
  const [lx, , lz] = spot(m, shaft).toArray()
  for (const s of [-0.62, 0.62]) { box(0.1, 8, 0.1, steel, lx + s, 2.6, lz - 0.5); box(0.1, 8, 0.1, steel, lx + s, 2.6, lz + 0.5) }
  for (let y = -0.8; y < 6.4; y += 1.2) { box(1.3, 0.06, 0.06, steel, lx, y, lz - 0.5) }
  box(2.2, 0.3, 1.6, dark, lx, 6.5, lz)
  root.add(still)
  merge(still)

  // --- The lift, which moves
  const lift = new Group(), cage = plain('#8ca3b8'), floor = plain('#33475a')
  box(1.02, 0.08, 0.9, floor, 0, 0.04, 0, lift); box(1.02, 0.08, 0.9, floor, 0, 1.5, 0, lift)
  for (let i = 0; i <= 6; i += 1) for (const z of [-0.43, 0.43]) if (z < 0 || i % 2 === 0) box(0.03, 1.42, 0.03, cage, -0.49 + i * 0.163, 0.77, z, lift)
  box(0.04, 5, 0.04, dark, -0.2, 4, 0, lift); box(0.04, 5, 0.04, dark, 0.2, 4, 0, lift)
  const people = painted(64, 48, (r) => {
    for (const [x, h, c, k] of [[4, 34, '#56718c', '#e2b78f'], [17, 38, '#8f86c8', '#c98f6b'], [31, 28, '#d9a441', '#f0cfa8'], [44, 36, '#5f9f7a', '#a9744f']] as const) {
      r(x, 48 - h, 9, 8, k); r(x, 48 - h, 9, 3, '#2a2030'); r(x + 2, 48 - h + 4, 1, 2, '#1b2430'); r(x + 6, 48 - h + 4, 1, 2, '#1b2430')
      r(x - 1, 48 - h + 8, 11, h - 8, c); r(x - 1, 48 - h + 8, 1, h - 8, 'rgba(255,255,255,.18)'); r(x + 4, 48 - 10, 1, 10, 'rgba(0,0,0,.35)')
    }
  })
  const crowd = lit(people, { transparent: true, alphaTest: 0.5, emissiveMap: people, emissive: '#ffffff', emissiveIntensity: 0.35 })
  const them = new Mesh(new PlaneGeometry(0.94, 0.72), crowd); them.position.set(0, 0.44, 0.1); lift.add(them)
  const bulb = new Mesh(new BoxGeometry(0.3, 0.05, 0.12), bright('#ffd89a')); bulb.position.set(0, 1.43, 0.2); lift.add(bulb)
  const inside = new PointLight('#ffc27a', 5, 4.2, 1.6); inside.position.set(0, 1.2, 0.5); lift.add(inside)
  merge(lift)
  lift.position.set(lx, 0, lz)
  root.add(lift)

  // --- Cover that can be shot away
  const crates = new Map<string, Group>()
  const planks = lit(painted(32, 32, (r) => { r(0, 0, 32, 32, '#2f6b74'); for (let y = 0; y < 32; y += 8) { r(0, y, 32, 1, '#4d97a0'); r(0, y + 7, 32, 1, '#1a3f46') } r(0, 0, 3, 32, '#265861'); r(29, 0, 3, 32, '#1e4a52'); r(11, 11, 10, 9, '#d9e6e4'); r(13, 13, 6, 1, '#2f6b74'); r(13, 16, 4, 1, '#2f6b74') }))
  for (const c of m.cover) { const g = new Group(); box(0.82, 0.62, 0.72, planks, 0, 0.31, 0, g); box(0.86, 0.07, 0.76, dark, 0, 0.64, 0, g); g.position.copy(spot(m, c.at)); crates.set(c.id, g); root.add(g) }

  // --- Lamps and neon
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
  const warm = lamp(3.75, 2.2, '#ffb765', 11, 2.7), cold = lamp(-4.6, -2.1, '#7fdcff', 9, 3.2)
  const sign = new Group()
  for (const [x, y, sx, sy] of [[-0.9, 0, 0.5, 0.09], [-0.9, 0.3, 0.5, 0.09], [-0.2, 0.15, 0.09, 0.5], [0.3, 0.15, 0.09, 0.5], [0.05, 0.36, 0.4, 0.09], [0.9, 0.15, 0.5, 0.09]] as const) { const b = new Mesh(new BoxGeometry(sx, sy, 0.05), bright('#ff5f9e')); b.position.set(x, y, 0); sign.add(b) }
  sign.position.set(2.6, 3.6, -(d - 1) / 2 - 3.5); root.add(sign)
  const pink = new PointLight('#ff5f9e', 8, 7, 1.6); pink.position.set(2.6, 3, -(d - 1) / 2 - 2.6); root.add(pink)

  return {
    root, lift, crates,
    live(t) {
      const flick = Math.sin(t * 31) > 0.93 && Math.sin(t * 2.1) > 0.4 ? 0.35 : 1
      cold.l.intensity = 9 * flick; cold.halo.opacity = 0.5 * flick
      warm.l.intensity = 11 + Math.sin(t * 5) * 0.3
      pink.intensity = 8 * (Math.sin(t * 17) > 0.97 ? 0.4 : 1); sign.visible = pink.intensity > 4
    },
    dispose() {
      root.traverse((o) => { if ((o as Mesh).isMesh) (o as Mesh).geometry.dispose() })
      materials.forEach((k) => k.dispose()); textures.forEach((t) => t.dispose())
    },
  }
}
