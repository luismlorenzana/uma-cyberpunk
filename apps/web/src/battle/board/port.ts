// The last lift's port at night: the lift in its shaft, the warehouse behind it, and what the lift does when it's won or lost.
import { AdditiveBlending, BoxGeometry, Color, Group, Mesh, MeshBasicMaterial, PlaneGeometry, PointLight, Vector3 } from 'three'
import { mirrored, widthOf, type Mission, type Tile } from '@cyber/rules/battle'
import { builder, merge, spot, type Place } from './builder'
import { lookOf } from './places'
import { back as overshoot, linear, out } from './clock'
import { painted } from './paint'
import { Machine } from './people'

/** Where the lift ends up: gone up, or a floor down on its brakes. */
const LIFTED = 3.4, DROPPED = -0.95

/** The last lift's port, lit as her home system (docs/rpg/definition.md §5). A later Heroine's opening is the lift turned over: it's built
 * as the first, and the whole port turned over with it. */
export function buildPort(given: Mission, system?: string): Place {
  const turned = given.blocked[0]![0] > (widthOf(given) - 1) / 2, m = turned ? mirrored(given) : given
  const flip = ([x, z]: Tile): Tile => (turned ? [widthOf(m) - 1 - x, z] : [x, z])
  const b = builder(m), { root, box, plain, bright, lit, steel, rust, dark, yellow, deep: d } = b, shaft = m.blocked[0]!
  // Past the board's left edge the shaft drops away, and the lift runs in one of its own.
  b.ground({ pad: 5, behind: (x) => (x >= 1 && x <= 6 ? 1 : 0), gap: (x, z) => x < 0 && x >= -2 && z >= 1 && z <= 3, shafts: [shaft] })
  b.backdrop(9, 15, 1.2)

  // --- Pipes, bollards, crates that aren't part of the board
  for (const x of [5.1, 5.45]) box(0.16, 0.16, 7, x > 5.2 ? rust : steel, x, 0.1, -0.6)
  box(1.5, 0.9, 1.1, rust, 6, 0.45, -1.9); box(1.3, 0.8, 1, plain('#2f6b74'), 6.1, 1.3, -1.9); box(1.2, 0.8, 1.1, yellow, 7.5, 0.4, 0.4)
  for (const x of [-3.6, 4.1, 6.6]) { box(0.26, 0.42, 0.26, dark, x, 0.2, (d - 1) / 2 + 0.2); box(0.34, 0.1, 0.34, yellow, x, 0.42, (d - 1) / 2 + 0.2) }

  // --- The lift's shaft: rails, a gantry, a red lamp
  const [lx, , lz] = spot(m, shaft).toArray()
  for (const s of [-0.62, 0.62]) { box(0.1, 8, 0.1, steel, lx + s, 2.6, lz - 0.5); box(0.1, 8, 0.1, steel, lx + s, 2.6, lz + 0.5) }
  for (let y = -0.8; y < 6.4; y += 1.2) { box(1.3, 0.06, 0.06, steel, lx, y, lz - 0.5) }
  box(2.2, 0.3, 1.6, dark, lx, 6.5, lz)
  b.set()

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

  const crates = b.crates()

  // --- Lamps and neon
  const warm = b.lamp(3.75, 2.2, '#ffb765', 11, 2.7), cold = b.lamp(-4.6, -2.1, '#7fdcff', 9, 3.2)
  const sign = new Group()
  for (const [x, y, sx, sy] of [[-0.9, 0, 0.5, 0.09], [-0.9, 0.3, 0.5, 0.09], [-0.2, 0.15, 0.09, 0.5], [0.3, 0.15, 0.09, 0.5], [0.05, 0.36, 0.4, 0.09], [0.9, 0.15, 0.5, 0.09]] as const) { const b = new Mesh(new BoxGeometry(sx, sy, 0.05), bright('#ff5f9e')); b.position.set(x, y, 0); sign.add(b) }
  sign.position.set(2.6, 3.6, -(d - 1) / 2 - 3.5); root.add(sign)
  const pink = new PointLight('#ff5f9e', 8, 7, 1.6); pink.position.set(2.6, 3, -(d - 1) / 2 - 2.6); root.add(pink)

  if (turned) root.scale.x = -1
  return {
    root, crates, wall: (id, at) => b.wall(id, flip(at)), stands: (u) => new Machine(u), ...(system && { light: lookOf(given, system).light }),
    live(t) {
      const flick = Math.sin(t * 31) > 0.93 && Math.sin(t * 2.1) > 0.4 ? 0.35 : 1
      cold.l.intensity = 9 * flick; cold.halo.opacity = 0.5 * flick
      warm.l.intensity = 11 + Math.sin(t * 5) * 0.3
      pink.intensity = 8 * (Math.sin(t * 17) > 0.97 ? 0.4 : 1); sign.visible = pink.intensity > 4
    },
    sync(state) { lift.position.y = !state.over ? 0 : state.over.won ? LIFTED : DROPPED },
    async ends(view, ending) { if (ending.won) await view.clock.tween(2600, (t) => { lift.position.y = t * LIFTED }, (t) => t * t) },
    /** The count ran out. It drops a floor and its brakes hold; nobody in it is hurt (§5). */
    async blow(view, sounds) {
      sounds.hum(1); sounds.music(0)
      const cannon = view.person('machine') as Machine
      // It draws breath, everything holds still, and then it fires.
      await view.clock.tween(520, (t) => { cannon.heatTo = 1 + t * 1.6 }, linear)
      sounds.hum(0); sounds.play('foe.blow')
      cannon.tint(1)
      const at = lift.position.clone().add(new Vector3(0.6, 0.9, 0)), flash = view.flash('#ffcf7a', 5, at)
      const from = cannon.group.position.clone().add(new Vector3(-0.4, 1.02, -0.34)), beam = new Mesh(new BoxGeometry(from.distanceTo(at) + 0.6, 0.42, 0.42), new MeshBasicMaterial({ color: new Color('#ffe2a0').multiplyScalar(2.4), transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }))
      beam.position.copy(from).add(at).multiplyScalar(0.5); root.add(beam)
      void view.clock.tween(360, (t) => { beam.scale.set(1, 1 - t, 1 - t); beam.material.opacity = 1 - t }, out).then(() => { beam.removeFromParent(); beam.geometry.dispose(); beam.material.dispose() })
      view.clock.freeze(90)
      view.shake(1)
      void view.clock.tween(500, (t) => { flash.material.opacity = 1 - t }).then(() => view.gone(flash))
      for (let i = 0; i < 30; i += 1) view.bit(at, '#ffb14d', 0.8, new Vector3(Math.cos(i * 2.4) * 3, 1 + (i % 5) * 0.7, Math.sin(i * 2.4) * 3), 0.7, 8)
      await view.clock.wait(160)
      await view.clock.tween(380, (t) => { lift.position.y = DROPPED * t * t }, linear)
      view.shake(0.8)
      await view.clock.tween(300, (t) => { lift.position.y = DROPPED + Math.sin(t * Math.PI) * 0.12 }, overshoot)
      cannon.heatTo = 0
      await view.clock.wait(700)
    },
    dispose: b.dispose,
  }
}
