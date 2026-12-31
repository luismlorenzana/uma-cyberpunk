// Any mission's place, built from its own data: its levels, its walls, whatever can be shot away, set off or picked up. A mission with
// something to show that no other has gets a builder of its own (`port.ts`, `platform.ts`, `lock.ts`). The rest are this, dressed as the
// place they're fought in (`places.ts`): there's no yard that isn't somewhere.
import { Group, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from 'three'
import { heightAt, same, type Mission, type State, type SwitchSetup, type Tile } from '@cyber/rules/battle'
import { builder, LEVEL, spot, type Place } from './builder'
import { linear, smooth } from './clock'
import { mark, painted } from './paint'
import { dress, type Look } from './places'

export interface Dress {
  /** Which windows are lit behind it, and what's on the far shore. The rest is the place's (`places.ts`). */
  seed: number
  /** Half the hall in the dark, the left: dressing only, as the unlit way's Lieutenant fights in (docs/foes.md). The rules don't change. */
  shade?: true
}
/** What each thing you can throw looks like while it still can be. Its shape says which it is, and so does its light. */
const LIGHTS: Readonly<Record<SwitchSetup['does'], string>> = { live: '#c79bff', drop: '#ffd666', door: '#8dffb8', lift: '#7fd8ea', dark: '#eafaff', airlock: '#ff8a6a', hack: '#ff6ad5' }
const HUNG = 3.4

export function buildYard(m: Mission, { seed, shade }: Dress, look: Look): Place {
  const { light, lamps, wall } = look
  const b = builder(m), { root, box, plain, bright, lit, steel, rust, dark, yellow, wide: w, deep: d } = b, front = (d - 1) / 2, side = (w - 1) / 2
  b.ground({ pad: 6, behind: (x) => (x >= 0 && x < w ? heightAt(m, [x, 0]) : 1), gap: () => false })
  b.backdrop(seed, w + 11, 0)
  const switches = m.switches ?? [], consoleAt = (t: Tile) => switches.some((k) => same(k.at, t))

  // --- Walls where a row of tiles is shut, and something parked where there's only one
  const ribs = lit(painted(32, 32, (r) => { r(0, 0, 32, 32, wall); for (let x = 0; x < 32; x += 8) { r(x, 0, 1, 32, 'rgba(255,255,255,.2)'); r(x + 7, 0, 1, 32, 'rgba(0,0,0,.35)') } r(0, 0, 32, 2, 'rgba(255,255,255,.28)'); r(0, 24, 32, 3, 'rgba(217,160,44,.8)') }))
  const shut = m.blocked.filter((t) => !consoleAt(t)), beside = ([x, z]: Tile) => shut.some(([k, l]) => l === z && Math.abs(k - x) === 1)
  for (const t of shut) {
    const p = spot(m, t)
    if (beside(t)) { box(1, 0.94, 0.34, ribs, p.x, p.y + 0.47, p.z); box(1, 0.08, 0.42, dark, p.x, p.y + 0.97, p.z) } else { box(0.66, 0.36, 0.66, rust, p.x, p.y + 0.18, p.z); box(0.52, 0.32, 0.52, steel, p.x + 0.03, p.y + 0.52, p.z - 0.02); box(0.7, 0.05, 0.7, dark, p.x, p.y + 0.38, p.z) }
  }
  for (const x of [-side - 1.7, side + 1.5]) { box(1.4, 0.9, 1.1, x < 0 ? rust : plain('#2f6b74'), x, 0.45, front - 1.4); box(1.1, 0.7, 0.9, yellow, x + 0.1, 1.25, front - 1.5) }
  for (const x of [-side + 0.4, 0, side - 0.4]) { box(0.26, 0.42, 0.26, dark, x, 0.2, front + 0.95); box(0.34, 0.1, 0.34, yellow, x, 0.42, front + 0.95) }

  // --- What can be thrown, each with its own light
  const consoles = switches.map((k) => { const p = spot(m, k.at), top = bright(LIGHTS[k.does]); box(0.5, 0.62, 0.4, dark, p.x, p.y + 0.31, p.z); box(0.42, 0.05, 0.3, top, p.x, p.y + 0.65, p.z); return { k, top } })
  dress(b, look, Math.max(...[...m.heights[0]!].map(Number)) * LEVEL)
  b.set()

  // --- What a switch moves
  const things = switches.map((k) => {
    const g = new Group(), tiles = (k.tiles ?? []).map((t) => spot(m, t))
    if (k.does === 'door') for (const p of tiles) { box(0.96, 1.1, 0.24, plain('#7a8da3', { metalness: 0.6 }), p.x, p.y + 0.55, p.z, g); box(0.96, 0.08, 0.28, bright(LIGHTS.door), p.x, p.y + 1.02, p.z, g) }
    // A lift stands up out of the floor, or sinks into it, by as many levels as it moves.
    if (k.does === 'lift') for (const [i, p] of tiles.entries()) { const from = heightAt(m, k.tiles![i]!), rise = Math.abs((k.to ?? 0) - from) * LEVEL; box(0.98, rise + 0.04, 0.98, ribs, p.x, p.y - rise / 2, p.z, g); box(0.98, 0.05, 0.98, steel, p.x, p.y + 0.01, p.z, g) }
    if (k.does === 'drop') { const load = plain('#4aa798', { transparent: true, opacity: 0.34, depthWrite: false }); for (const p of tiles) box(0.92, 0.84, 0.92, load, p.x, p.y + HUNG + 0.42, p.z, g).castShadow = false }
    if (k.does === 'airlock' && tiles[0]) { box(0.16, 1.5, 1.1, plain('#3a2430'), tiles[0].x, tiles[0].y + 0.75, tiles[0].z, g); box(0.2, 0.1, 1.2, bright(LIGHTS.airlock), tiles[0].x, tiles[0].y + 1.5, tiles[0].z, g) }
    root.add(g)
    return { k, g, lies: k.does === 'drop' ? tiles.map((p, i) => { const c = new Group(); box(0.92, 0.84, 0.92, ribs, p.x, p.y + 0.42, p.z, c); c.visible = false; root.add(c); return { t: k.tiles![i]!, c } }) : [] }
  })
  // --- The ways out, lit on the floor, and anything worth a detour
  const way = mark('exit'), ways = (m.exits ?? []).flatMap((e) => e.tiles.map((t) => { const p = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: way, transparent: true, depthWrite: false, toneMapped: false, opacity: 0.6 })); p.rotation.x = -Math.PI / 2; p.position.copy(spot(m, t)); p.position.y += 0.008; root.add(p); return { id: e.id, p } }))
  const cases = b.cases(), crates = b.crates()
  const warm = b.lamp(-side - 1.1, 0.4, lamps[0], 11, 2.5), cold = b.lamp(side + 0.9, -front - 0.7, lamps[1], 9, 3.3)
  // The dark half: the left of the floor in shadow, and its lamp out.
  if (shade) {
    const dim = new Mesh(new PlaneGeometry(w / 2 + 2, d + 4), new MeshBasicMaterial({ color: '#02040a', transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }))
    dim.name = 'shade'; dim.rotation.x = -Math.PI / 2; dim.position.set(-w / 4 - 1, 0.012, 0); dim.renderOrder = 1; root.add(dim)
  }
  const lampsOn = shade ? 0 : 1

  let out = false, used: readonly string[] = []
  return {
    root, crates, wall: b.wall, light,
    live(t) {
      const k = out ? 0.06 : 1
      warm.l.intensity = (11 + Math.sin(t * 5) * 0.3) * k * lampsOn; cold.l.intensity = 9 * k * (Math.sin(t * 21) > 0.96 ? 0.4 : 1)
      warm.halo.opacity = 0.5 * k * lampsOn; cold.halo.opacity = 0.5 * k
      for (const { k: s, top } of consoles) top.color.set(LIGHTS[s.does]).multiplyScalar(used.includes(s.id) ? 0.16 : 0.8 + Math.sin(t * 4 + s.at[0]) * 0.3)
      cases.live(t)
    },
    sync(state: State) {
      out = state.dark > state.time; used = state.used
      for (const { k, g, lies } of things) {
        const thrown = used.includes(k.id)
        if (k.does === 'door' || k.does === 'drop') g.visible = !thrown
        if (k.does === 'lift') g.position.y = thrown ? ((k.to ?? 0) - heightAt(m, k.tiles![0]!)) * LEVEL : 0
        for (const l of lies) l.c.visible = state.dropped.some((t) => same(t, l.t))
      }
      for (const { id, p } of ways) p.visible = !state.sealed.includes(id)
      cases.sync(state)
    },
    async uses(view, what) {
      const { k, g } = things.find((x) => x.k.id === what)!
      if (k.does === 'door') { await view.clock.tween(420, (t) => { g.position.y = -1.2 * t }, smooth); g.position.y = 0; g.visible = false }
      else if (k.does === 'lift') await view.clock.tween(700, (t) => { g.position.y = ((k.to ?? 0) - heightAt(m, k.tiles![0]!)) * LEVEL * t }, smooth)
      else if (k.does === 'drop') {
        await view.clock.tween(380, (t) => { g.position.y = -HUNG * t * t }, linear)
        view.shake(1); view.clock.freeze(60); g.position.y = 0; g.visible = false
        for (const t of k.tiles ?? []) view.wash([t], '#d9c39a')
      } else if (k.does === 'dark') { out = true; await view.clock.wait(420) }
      else if (k.does === 'airlock') { for (let i = 0; i < 24; i += 1) { const p = spot(m, k.tiles![i % k.tiles!.length]!); view.bit(p.clone().add(new Vector3(0, 0.3 + (i % 4) * 0.25, 0)), '#dff6ff', 0.6, new Vector3(p.x < 0 ? -4 : 4, 0, 0), 0.4, 0) } view.shake(0.6); await view.clock.wait(420) }
      else { for (const t of k.tiles ?? []) view.wash([t], '#c79bff'); view.shake(0.5); await view.clock.wait(300) }
    },
    async changes(view, change) {
      const c = m.changes?.find((x) => x.id === change)
      for (const t of c?.shells?.tiles ?? []) view.wash([t], '#ff9a5a')
      view.shake(c?.shells ? 0.9 : 0.4)
      await view.clock.wait(420)
    },
    async ends(view, ending) { if (!ending.won) view.shake(0.8); await view.clock.wait(ending.won ? 700 : 500) },
    dispose() { way.dispose(); cases.dispose(); b.dispose() },
  }
}
