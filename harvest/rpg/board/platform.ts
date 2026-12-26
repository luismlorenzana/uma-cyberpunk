// Shift change's platform: a cage car waiting on the right with its gate open, your skiff on the left, a footbridge at the
// back, and the way she's being marched painted on the floor in light.
import { AdditiveBlending, BoxGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, PointLight, Vector3 } from 'three'
import { at, same, setupOf, unitOf, type Mission, type State, type Tile } from '@cyber/rules-battle'
import { builder, LEVEL, merge, spot, UNDER, type Place } from './builder'
import { linear, out, smooth } from './clock'
import { chevron, glow, mark, painted } from './paint'

/** How far the car goes once it has her. */
const GONE = 11

export function buildPlatform(m: Mission): Place {
  const b = builder(m), { root, box, plain, bright, lit, steel, rust, dark, yellow } = b
  const goal = m.goal.kind === 'rescue' ? m.goal : null
  if (!goal) throw new Error(`${m.id} has nobody to walk out`)
  const { route, march } = setupOf(m, goal.unit).collar!, line = route.at(-1)!
  b.ground({ pad: 6, behind: () => 1, gap: (x, z) => x < 0 && z >= 3 })
  b.backdrop(23, 21, -0.4)

  // --- What fills the tiles nobody can stand on
  const ribs = lit(painted(64, 32, (r) => { r(0, 0, 64, 32, '#8a4b34'); for (let x = 0; x < 64; x += 4) { r(x, 2, 1, 28, '#b0694c'); r(x + 3, 2, 1, 28, '#5d2f21') } r(0, 0, 64, 2, '#c07d5e'); r(0, 30, 64, 2, '#45231a'); r(25, 9, 14, 13, '#d9e6e4'); r(28, 12, 8, 2, '#8a4b34'); r(28, 16, 5, 2, '#8a4b34') }))
  const long = m.blocked.filter(([x, z]) => m.blocked.some(([k, l]) => l === z && Math.abs(k - x) === 1))
  if (long.length) { const mid = long.reduce((v, t) => v.add(spot(m, t)), new Vector3()).divideScalar(long.length); box(long.length - 0.1, 0.86, 0.84, ribs, mid.x, 0.43, mid.z); box(long.length, 0.05, 0.9, dark, mid.x, 0.88, mid.z) }
  for (const t of m.blocked.filter((k) => !long.includes(k))) { const p = spot(m, t); box(0.62, 0.34, 0.62, yellow, p.x, 0.17, p.z); box(0.5, 0.3, 0.5, steel, p.x + 0.03, 0.49, p.z - 0.02); box(0.66, 0.05, 0.66, dark, p.x, 0.36, p.z) }

  // --- The footbridge's rail, a signal, and what's stacked past the edges
  const back = spot(m, [0, 0]).z - 0.46
  for (let x = 3; x <= 7; x += 1) box(0.06, 0.5, 0.06, steel, spot(m, [x, 0]).x - 0.5, 2 * LEVEL + 0.25, back)
  box(4, 0.06, 0.06, steel, spot(m, [4, 0]).x + 0.5, 2 * LEVEL + 0.5, back); box(4, 0.04, 0.04, steel, spot(m, [4, 0]).x + 0.5, 2 * LEVEL + 0.28, back)
  box(1.5, 0.9, 1.1, rust, 7.9, 0.45, 2.4); box(1.3, 0.7, 1, plain('#2f6b74'), 7.8, 1.25, 2.4); box(1.1, 0.8, 1, yellow, -6.4, LEVEL + 0.4, -3.9)
  for (const x of [-4.2, 0.2, 4.4]) { box(0.26, 0.42, 0.26, dark, x, 0.2, 3.2); box(0.34, 0.1, 0.34, yellow, x, 0.42, 3.2) }
  // The rails the car runs on, off to the right.
  const door = spot(m, line)
  for (const z of [-0.95, 0.95]) box(9, 0.07, 0.1, steel, door.x + 5, 0.035, door.z + z)
  for (let i = 0; i < 9; i += 1) box(0.2, 0.05, 2.5, dark, door.x + 1.1 + i, 0.02, door.z)
  b.set()

  // --- The cage car, gate open
  const car = new Group(), red = bright('#ff4a3a'), bars = plain('#8b98a8')
  box(2.7, 0.16, 2.4, dark, 0, 0.16, 0, car); box(2.7, 0.14, 2.4, plain('#3a2430'), 0, 1.72, 0, car); box(2.7, 1.5, 0.08, plain('#4a2a34'), 0, 0.95, -1.16, car); box(0.08, 1.5, 2.4, plain('#4a2a34'), 1.32, 0.95, 0, car)
  for (let i = 0; i <= 9; i += 1) box(0.045, 1.46, 0.045, bars, -1.3 + i * 0.29, 0.95, 1.16, car)
  for (const z of [-1.05, -0.75, 0.75, 1.05]) box(0.045, 1.46, 0.045, bars, -1.32, 0.95, z, car)
  box(2.4, 0.05, 0.05, red, 0, 1.6, 1.2, car); box(0.05, 0.05, 1.2, red, -1.34, 1.6, 0, car)
  for (const x of [-0.85, 0.85]) for (const z of [-0.95, 0.95]) box(0.44, 0.24, 0.16, steel, x, 0.1, z, car)
  const inside = new PointLight('#ff5a4a', 7, 4.4, 1.6); inside.position.set(0, 1.3, 0.2); car.add(inside)
  merge(car)
  const gate = new Group()
  for (let i = 0; i <= 5; i += 1) box(0.05, 1.42, 0.05, bars, 0, 0, -0.55 + i * 0.22, gate)
  box(0.07, 0.07, 1.2, bars, 0, 0.7, 0, gate); merge(gate); car.add(gate)
  const HOME = door.x + 1.98, OPEN = 2.05, SHUT = 0.94
  car.position.set(HOME, 0, door.z); gate.position.set(-1.32, OPEN, 0)
  root.add(car)

  // --- Your skiff, and its lamp
  const skiff = new Group(), exit = goal.exit.map((t) => spot(m, t)), quay = exit.reduce((v, p) => v.add(p), new Vector3()).divideScalar(exit.length)
  box(1.5, 0.34, 2.1, plain('#2c6f86'), 0, 0, 0, skiff); box(1.2, 0.12, 1.8, plain('#1b2f3d'), 0, 0.16, 0, skiff); box(1.6, 0.08, 2.2, plain('#7fc7d8'), 0, 0.12, 0, skiff); box(0.8, 0.5, 0.5, plain('#24505f'), -0.2, 0.4, -0.75, skiff)
  box(0.06, 1.1, 0.06, dark, -0.55, 0.7, 0.85, skiff); const bulb = bright('#8dffb8'); box(0.16, 0.12, 0.16, bulb, -0.55, 1.28, 0.85, skiff)
  merge(skiff)
  const welcome = new PointLight('#8dffb8', 5, 5, 1.6); welcome.position.set(-0.3, 1.4, 0.7); skiff.add(welcome)
  const MOORED = quay.x - 1.45, ABOARD = new Vector3(MOORED + 0.15, UNDER + 1.32, quay.z)
  skiff.position.set(MOORED, UNDER + 1.05, quay.z); root.add(skiff)

  // --- On the floor: her route, the way out, and the case worth a detour
  const paint = { next: chevron(true), later: chevron(false), exit: mark('exit') }
  const decal = (tile: Tile, map: MeshBasicMaterial['map'], turn = 0) => {
    const p = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }))
    p.rotation.set(-Math.PI / 2, 0, turn); p.position.copy(spot(m, tile)); p.position.y += 0.007; root.add(p)
    return p
  }
  const arrows = route.slice(1).map((t, i) => { const [x, z] = route[i]!; return decal(t, paint.later, Math.atan2(z - t[1], t[0] - x)) })
  const ways = goal.exit.map((t) => decal(t, paint.exit))
  const cases = (m.prizes ?? []).map((p) => {
    const g = new Group()
    box(0.5, 0.26, 0.34, plain('#d7b24a'), 0, 0.13, 0, g); box(0.52, 0.04, 0.36, dark, 0, 0.18, 0, g); box(0.1, 0.08, 0.02, bright('#fff6c8'), 0, 0.16, 0.18, g)
    const halo = new Mesh(new PlaneGeometry(1.2, 1.2), new MeshBasicMaterial({ map: glow('#ffd666'), transparent: true, blending: AdditiveBlending, depthWrite: false, opacity: 0.5, toneMapped: false }))
    halo.position.set(0, 0.25, 0.05); g.add(halo); g.position.copy(spot(m, p.at)); root.add(g)
    return { id: p.id, g, halo: halo.material }
  })
  const crates = b.crates()
  const warm = b.lamp(-5.7, -0.3, '#ffb765', 11, 2.4), cold = b.lamp(5.6, -3.7, '#b48cff', 9, 3.4)
  let free = false

  return {
    root, crates, wall: b.wall,
    light: { sky: ['#07060f', '#171230', '#39285a', '#7a4a63'], fog: { colour: '#1c1830', density: 0.012 }, rim: { strength: 0.9, dir: [-0.6, 0.8], colour: '#c3b8ff' } },
    live(t) {
      cold.l.intensity = 9 * (Math.sin(t * 23) > 0.96 ? 0.4 : 1); warm.l.intensity = 10 + Math.sin(t * 5) * 0.3
      inside.intensity = 6 + Math.sin(t * 3.1) * 1.2
      skiff.position.y = UNDER + 1.05 + Math.sin(t * 1.3) * 0.04; skiff.rotation.z = Math.sin(t * 0.9) * 0.012
      welcome.intensity = free ? 8 + Math.sin(t * 4) * 3 : 4
      for (const w of ways) w.material.opacity = free ? 0.75 + Math.sin(t * 4) * 0.25 : 0.4
      for (const a of arrows) if (a.material.map === paint.next) a.material.opacity = 0.75 + Math.sin(t * 4.2) * 0.25
      for (const c of cases) c.halo.opacity = 0.4 + Math.sin(t * 2.4) * 0.15
    },
    sync(state: State) {
      const her = unitOf(state, goal.unit), here = route.findIndex((t) => same(t, at(her)))
      free = !her.held
      const step = her.pinned ? 0 : her.hp.legs > 0 ? march : 1
      arrows.forEach((a, i) => { a.visible = her.held && i + 1 > here; a.material.map = i + 1 <= here + step ? paint.next : paint.later; a.material.opacity = 1 })
      for (const c of cases) c.g.visible = !state.found.includes(c.id)
      const taken = !!state.over && !state.over.won && state.over.why === 'taken'
      car.position.x = HOME + (taken ? GONE : 0); gate.position.y = taken ? SHUT : OPEN
      skiff.position.x = MOORED
    },
    elsewhere(state) {
      if (!state.over) return []
      if (!state.over.won) return state.over.why === 'taken' ? [{ id: goal.unit, at: null }] : []
      return goal.exit.some((t) => same(t, at(unitOf(state, goal.unit)))) ? [{ id: goal.unit, at: ABOARD }] : []
    },
    async ends(view, ending, sounds) {
      const { clock } = view, her = view.person(goal.unit).group
      if (ending.won) {
        const [x, z] = [her.position.x, her.position.z], aboard = exit.some((p) => Math.abs(p.x - x) < 0.1 && Math.abs(p.z - z) < 0.1)
        view.flareUp(goal.unit, '#8dffb8')
        if (!aboard) { await clock.wait(700); return }
        const from = her.position.clone(), to = ABOARD
        view.person(goal.unit).face = 'W'
        await clock.tween(520, (t) => { her.position.lerpVectors(from, to, t); her.position.y += Math.sin(t * Math.PI) * 0.4 }, smooth)
        view.person(goal.unit).face = 'S'
        await clock.wait(900)
      } else if (ending.why === 'taken') {
        const from = her.position.clone(), to = new Vector3(HOME - 0.2, 0.24, door.z)
        // Into the dark of it. She's gone from sight before the gate comes down.
        await clock.tween(640, (t) => { her.position.lerpVectors(from, to, t); view.person(goal.unit).fade(Math.min(1, 2.4 - t * 2.4)) }, linear)
        sounds.play('door')
        await clock.tween(260, (t) => { gate.position.y = OPEN + (SHUT - OPEN) * t }, (t) => t * t)
        view.shake(0.6); sounds.music(0)
        await clock.wait(420)
        await clock.tween(1500, (t) => { car.position.x = HOME + GONE * t }, (t) => t * t)
      } else await clock.tween(400, () => {}, out)
    },
    dispose() { Object.values(paint).forEach((t) => t.dispose()); for (const c of cases) c.halo.map?.dispose(); b.dispose() },
  }
}
