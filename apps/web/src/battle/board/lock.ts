// The dry lock: a hauler against the quay with its gate down, an empty basin, a crane, a cable, and a water gate at the
// front that lets the sea in.
import { AdditiveBlending, BoxGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PointLight, Vector3 } from 'three'
import { same, type Mission, type Unit } from '@cyber/rules/battle'
import { builder, LEVEL, merge, spot, UNDER, type Place } from './builder'
import { linear, out, smooth } from './clock'
import { arcs, painted } from './paint'
import { Gate, Turret } from './people'

const DEEP = 0.16, DRY = -0.12, HUNG = 3.5

export function buildLock(m: Mission): Place {
  const b = builder(m), { root, box, plain, bright, lit, steel, rust, dark, yellow, wide: w, deep: d } = b
  if (m.goal.kind !== 'hold') throw new Error(`${m.id} has nothing to hold`)
  const gateTile = m.units.find((u) => m.goal.kind === 'hold' && u.id === m.goal.unit)!.at, door = spot(m, gateTile)
  const crane = m.switches!.find((k) => k.does === 'drop')!, cable = m.switches!.find((k) => k.does === 'live')!, tide = m.changes!.find((c) => c.flood)!, basin = tide.flood!
  b.ground({ pad: 6, behind: (x) => (x < 7 ? 2 : 1), gap: (x) => x < 0 })
  b.backdrop(31, 22, 1.5)

  // --- The hauler, filling the left side, with its gate in the board's own column
  const hull = plain('#3d5468'), trim = plain('#8fb2c8'), left = door.x - 0.5
  box(5, 3.4, 9, hull, left - 2.55, 0.9, 0.2); box(5.1, 0.2, 9.1, trim, left - 2.55, 2.65, 0.2); box(3.2, 1.1, 4, plain('#30455a'), left - 3.2, 3.2, -1.2)
  for (const z of [-3.2, 1.6, 3.2]) { box(1.4, 0.12, 0.9, dark, left - 1.5, 2.78, z); box(1.2, 0.04, 0.7, trim, left - 1.5, 2.85, z) }
  for (let z = -4; z <= 4.4; z += 0.7) box(0.05, 0.4, 0.05, trim, left - 0.12, 2.95, z)
  box(0.05, 0.05, 8.6, trim, left - 0.12, 3.15, 0.2)
  box(5.05, 0.16, 9.05, rust, left - 2.55, 0.1, 0.2)
  const hold = painted(64, 48, (r) => {
    r(0, 0, 64, 48, '#ffcf8a'); r(0, 0, 64, 6, '#c98a4a'); r(0, 40, 64, 8, '#8a5a34')
    for (const [x, h, c, k] of [[3, 30, '#56718c', '#e2b78f'], [14, 34, '#8f86c8', '#c98f6b'], [25, 25, '#d9a441', '#f0cfa8'], [36, 33, '#5f9f7a', '#a9744f'], [48, 28, '#b5656b', '#e2b78f']] as const) { r(x, 46 - h, 9, 8, k); r(x, 46 - h, 9, 3, '#2a2030'); r(x - 1, 46 - h + 8, 11, h - 8, c) }
  })
  const inside = new Mesh(new PlaneGeometry(1.7, 1.25), lit(hold, { emissiveMap: hold, emissive: '#ffffff', emissiveIntensity: 0.55 }))
  inside.position.set(left - 0.02, door.y + 0.62, door.z); inside.rotation.y = Math.PI / 2; b.still.add(inside)
  for (const z of [-0.95, 0.95]) box(0.2, 1.5, 0.16, yellow, left + 0.04, door.y + 0.7, door.z + z)
  box(0.2, 0.16, 2.06, yellow, left + 0.04, door.y + 1.5, door.z)
  // --- The far side: stacks, bollards, the water gate's frame along the front
  box(1.6, 1, 1.2, rust, 7, LEVEL + 0.5, -2.6); box(1.4, 0.9, 1.1, plain('#2f6b74'), 6.9, LEVEL + 1.45, -2.6); box(1.3, 0.9, 1.2, yellow, 7.4, 0.45, 1.8)
  const sluice = spot(m, [3, d - 1]), front = (d - 1) / 2 + 0.62
  // In the face of the quay, below the floor, so it never stands in front of anybody.
  for (const x of [-1.75, 1.75]) box(0.34, 1.5, 0.3, steel, sluice.x + x, -0.8, front)
  box(3.9, 0.16, 0.34, yellow, sluice.x, -0.06, front)
  for (const t of m.blocked.filter((k) => !same(k, crane.at) && !same(k, cable.at))) { const p = spot(m, t); box(0.86, 0.7, 0.86, rust, p.x, p.y + 0.35, p.z); box(0.9, 0.06, 0.9, dark, p.x, p.y + 0.72, p.z) }

  // --- Two consoles, each with its own light: yellow for the crane, violet for the cable
  const consoles = [[crane.at, '#ffd666'], [cable.at, '#c79bff']] as const
  const lamps = consoles.map(([t, colour]) => { const p = spot(m, t); box(0.5, 0.62, 0.4, dark, p.x, p.y + 0.31, p.z); const top = bright(colour); box(0.42, 0.05, 0.3, top, p.x, p.y + 0.65, p.z); return { top, colour } })
  // --- The crane's mast and arm, and the pylons the cable hangs between
  const under = crane.tiles!.map((t) => spot(m, t)), load = under.reduce((v, p) => v.add(p), new Vector3()).divideScalar(under.length), mast = spot(m, [crane.at[0], 0])
  box(0.26, 5.2, 0.26, yellow, mast.x + 0.7, mast.y + 2.5, mast.z - 0.75)
  const reach = new Vector3(load.x - mast.x - 0.7, 0, load.z - mast.z + 0.75), arm = new Mesh(new BoxGeometry(reach.length() + 0.8, 0.2, 0.2), yellow)
  arm.position.set((mast.x + 0.7 + load.x) / 2, mast.y + 4.9, (mast.z - 0.75 + load.z) / 2); arm.rotation.y = -Math.atan2(reach.z, reach.x); b.still.add(arm)
  const post = spot(m, cable.at); box(0.14, 2.6, 0.14, steel, post.x, post.y + 1.3, post.z - 0.36)
  b.set()

  // It hangs over the board all fight, so it's thin until it falls.
  const ghost = plain('#4aa798', { transparent: true, opacity: 0.34, depthWrite: false })
  const ribs = lit(painted(32, 32, (r) => { r(0, 0, 32, 32, '#2f7f74'); for (let x = 0; x < 32; x += 4) { r(x, 1, 1, 30, '#4aa798'); r(x + 3, 1, 1, 30, '#1c524b') } r(0, 0, 32, 2, '#66c2b2'); r(0, 30, 32, 2, '#143d38') }))
  const crate = new Group(); for (const p of under) box(0.92, 0.84, 0.92, ghost, p.x - load.x, 0.42, p.z - load.z, crate).castShadow = false
  const rope = new Mesh(new BoxGeometry(0.04, 4, 0.04), dark); rope.position.y = 2.9; crate.add(rope)
  crate.position.set(load.x, HUNG, load.z); root.add(crate)
  // One box a tile for what's left lying there, since somebody may have been standing under the other.
  const lying = crane.tiles!.map((t) => { const g = new Group(), p = spot(m, t); box(0.92, 0.84, 0.92, ribs, p.x, p.y + 0.42, p.z, g); root.add(g); return { t, g } })

  // --- The water, and the doors that hold it back
  const xs = basin.map(([x]) => x), zs = basin.map(([, z]) => z), a = spot(m, [Math.min(...xs), Math.min(...zs)], 0), z = spot(m, [Math.max(...xs), Math.max(...zs)], 0)
  const sea = new MeshStandardMaterial({ color: '#1d6f8c', transparent: true, opacity: 0.66, roughness: 0.18, metalness: 0.5, emissive: '#1b9ec4', emissiveIntensity: 0.12, depthWrite: false })
  const water = new Mesh(new PlaneGeometry(z.x - a.x + 1, z.z - a.z + 1), sea); water.rotation.x = -Math.PI / 2; water.position.set((a.x + z.x) / 2, DRY, (a.z + z.z) / 2); water.renderOrder = 2; root.add(water)
  const doors = [-1, 1].map((side) => { const g = new Group(); box(1.55, 1.5, 0.16, steel, 0, 0, 0, g); box(1.55, 0.14, 0.2, yellow, 0, 0.5, 0, g); g.position.set(sluice.x + side * 0.79, -0.9, front); root.add(g); return { g, side } })
  const boat = new Group(); box(3, 0.5, 1.3, plain('#5b2a34'), 0, 0, 0, boat); box(2.8, 0.1, 1.1, dark, 0, 0.27, 0, boat); box(0.7, 0.6, 0.7, plain('#7a3a45'), 0.9, 0.5, 0, boat); box(0.16, 0.16, 0.16, bright('#ff4a3a'), -1.3, 0.4, 0, boat); merge(boat); root.add(boat)
  const wire = new Mesh(new BoxGeometry(0.05, 0.05, 5.4), new MeshStandardMaterial({ color: '#20242c', emissive: '#c79bff', emissiveIntensity: 0 })); root.add(wire)
  const crates = b.crates(), warm = new PointLight('#ffc27a', 9, 6, 1.6); warm.position.set(left + 0.6, door.y + 1.1, door.z); root.add(warm)
  const beacon = b.lamp(w / 2 + 1.4, -3.4, '#7fdcff', 9, 3.4), glare = new MeshBasicMaterial({ map: arcs(), transparent: true, blending: AdditiveBlending, depthWrite: false, opacity: 0, toneMapped: false })
  const sheen = new Mesh(new PlaneGeometry(z.x - a.x + 1, z.z - a.z + 1), glare); sheen.rotation.x = -Math.PI / 2; sheen.position.set(water.position.x, DEEP + 0.02, water.position.z); sheen.renderOrder = 3; root.add(sheen)

  let live = false, wet = false, used: readonly string[] = []
  const AWAY = front + 5, MOORED = front + 0.95
  const set = (open: number) => { for (const k of doors) k.g.position.x = sluice.x + k.side * (0.79 + open * 1.5) }
  const slack = (fallen: boolean) => { wire.position.set(post.x + 0.1, fallen ? DEEP + 0.03 : post.y + 2.5, post.z + (fallen ? 2.6 : 2.35)); wire.rotation.x = fallen ? 0.02 : -0.1 }

  return {
    root, crates, wall: b.wall, own: new Set(['water'] as const),
    light: { sky: ['#050b14', '#0d2433', '#1f4a5a', '#7a6a4f'], fog: { colour: '#10242f', density: 0.012 }, rim: { strength: 0.9, dir: [-0.6, 0.8], colour: '#b5f0ff' } },
    stands: (u: Unit) => (same([u.x, u.z], gateTile) ? new Gate(u) : new Turret(u)),
    live(t) {
      warm.intensity = 9 + Math.sin(t * 3) * 0.6; beacon.l.intensity = 9 * (Math.sin(t * 19) > 0.95 ? 0.4 : 1)
      const flash = live ? 0.3 + Math.sin(t * 47) * 0.14 + Math.sin(t * 13) * 0.1 : 0
      sea.emissiveIntensity = 0.12 + flash; sea.emissive.set(live ? '#c79bff' : '#1b9ec4'); glare.opacity = Math.min(1, flash * 2.2)
      ;(wire.material as MeshStandardMaterial).emissiveIntensity = live ? 2 + flash : 0
      if (wet) water.position.y = DEEP + Math.sin(t * 1.6) * 0.012
      if (!used.includes(crane.id)) { crate.rotation.y = Math.sin(t * 0.7) * 0.05; crate.position.x = load.x + Math.sin(t * 0.9) * 0.05 }
      boat.position.y = UNDER + 0.95 + Math.sin(t * 1.2) * 0.04
      lamps.forEach((k, i) => k.top.color.set(k.colour).multiplyScalar(used.includes([crane, cable][i]!.id) ? 0.18 : i === 1 && !wet ? 0.35 : 0.8 + Math.sin(t * 4 + i) * 0.35))
    },
    sync(state) {
      wet = state.changed.includes(tide.id); live = state.live > state.time; used = state.used
      water.position.y = wet ? DEEP : DRY; water.visible = wet; set(wet ? 1 : 0)
      boat.position.set(sluice.x - 0.2, UNDER + 0.95, wet ? MOORED : AWAY); boat.visible = wet
      crate.visible = !used.includes(crane.id); crate.position.y = HUNG
      for (const l of lying) l.g.visible = state.dropped.some((t) => same(t, l.t))
      slack(used.includes(cable.id))
    },
    /** The sea comes in, and a boat with it. Or a ship overhead has seen you. */
    async changes(view, change) {
      const shells = m.changes!.find((c) => c.id === change)?.shells
      if (shells) {
        for (const [i, t] of shells.tiles.entries()) {
          const p = spot(m, t), fall = view.flash('#ffb06a', 0.8, p.clone().add(new Vector3(1.6, 7, -1)))
          void view.clock.wait(i * 55).then(() => view.clock.tween(260, (k) => fall.position.set(p.x + 1.6 * (1 - k), p.y + 7 * (1 - k), p.z - (1 - k)), linear)).then(() => { view.gone(fall); view.shake(0.6); view.wash([t], '#ff9a5a'); for (let n = 0; n < 7; n += 1) view.bit(p.clone().add(new Vector3(0, 0.1, 0)), n % 2 ? '#ffc36a' : '#d9c39a', 0.9, new Vector3(Math.cos(n * 0.9) * 2, 2 + (n % 3) * 0.7, Math.sin(n * 0.9) * 2), 0.5, 8) })
        }
        await view.clock.wait(330 + shells.tiles.length * 55)
        return
      }
      boat.visible = water.visible = true
      view.shake(0.5)
      await view.clock.tween(600, (t) => set(t), smooth)
      await view.clock.tween(1100, (t) => { water.position.y = DRY + (DEEP - DRY) * t; boat.position.z = AWAY + (MOORED - AWAY) * t }, smooth)
      wet = true
    },
    async uses(view, what) {
      if (what === crane.id) {
        await view.clock.tween(380, (t) => { crate.position.y = HUNG + (load.y - HUNG) * t * t }, linear)
        view.shake(1); view.clock.freeze(60)
        for (let i = 0; i < 22; i += 1) view.bit(load.clone().add(new Vector3(0, 0.2, 0)), '#d9c39a', 0.9, new Vector3(Math.cos(i * 2.4) * 2.4, 0.8 + (i % 4) * 0.4, Math.sin(i * 2.4) * 2.4), 0.6, 6)
        return
      }
      const from = wire.position.clone()
      await view.clock.tween(320, (t) => { wire.position.y = from.y + (DEEP - from.y) * t * t; wire.rotation.x = -0.1 * (1 - t) }, linear)
      live = true; view.shake(0.7)
      for (const t of basin.filter((_, i) => i % 3 === 0)) view.bit(spot(m, t, DEEP), '#d9b8ff', 1.1, new Vector3(0, 1.6, 0), 0.4, 5)
      await view.clock.wait(300)
    },
    async ends(view, ending) {
      if (!ending.won) { view.shake(1); await view.clock.wait(500); return }
      // The gate comes up, and she's away: the light goes out of the doorway as she lifts.
      const g = view.person('gate') as Gate
      await view.clock.tween(900, (t) => g.close(t), smooth)
      await view.clock.tween(700, (t) => { warm.intensity = 9 * (1 - t) }, out)
    },
    dispose() { sea.dispose(); water.geometry.dispose(); glare.map?.dispose(); glare.dispose(); (wire.material as MeshStandardMaterial).dispose(); b.dispose() },
  }
}
