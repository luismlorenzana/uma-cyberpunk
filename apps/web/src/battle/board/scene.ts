// The battle board on uma-stage's look path (LR8): the port, everyone on it, the marks on the ground, and the camera. It
// decides nothing. The director tells it what happened, and it shows that on its own clock.
import { AdditiveBlending, BoxGeometry, Color, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3, type Texture } from 'three'
import { SceneStage, type LookScene, type SceneLight, type TierName } from '@luismlorenzana/uma-stage/look'
import { at, depthOf, heightAt, keyOf, setupOf, sideOf, widthOf, type Dir, type Ending, type Mission, type Part, type State, type Tile } from '@cyber/rules/battle'
import type { Cast } from '../cast'
import type { Sounds } from '../sound'
import { keepUp, Clock, linear, out, smooth, type Ease } from './clock'
import { glow, mark, painted, type Mark } from './paint'
import { Gate, Machine, Rig, type Person } from './people'
import type { Pose } from './pixels'
import { LEVEL, spot, type Place } from './builder'
import { GroundView } from './ground'
import { between, fit, FOV, nearView, place, planView, STRIKE_VIEW, type View } from '../view'

export const NIGHT: SceneLight = {
  key: { colour: '#b9d3ff', intensity: 1.9, from: [-9, 15, 6], to: [0, 0, 0], box: 11 },
  hemi: { sky: '#7391c4', ground: '#3a3147', intensity: 1.6 },
  fog: { colour: '#14233a', density: 0.012 },
  sky: ['#060a14', '#101d36', '#2c3a5e', '#5a4a6a'],
  exposure: 1.2,
  post: { bloomStrength: 0.42, bloomThreshold: 0.86, bloomRadius: 0.5, vignette: 0.34, saturation: 1.12, contrast: 1.12, split: 0.16, aperture: 0.00055, maxblur: 0.006, aberration: 0.0016 },
  rim: { strength: 0.9, dir: [-0.6, 0.8], colour: '#a8dcff' },
}

/** How much there is to see of somebody nobody can aim at. */
export const HIDDEN = 0.32
/** The opening look at what matters: who it's on, and from where. */
export interface Reveal { unit: string; elevation: number; azimuth: number; distance: number; /** Where it looks, from her feet, and how far that drifts. */ from: readonly [number, number, number]; drift: number }
export interface Marked { tile: Tile; kind: Mark }
export interface BoardOptions { canvas: HTMLCanvasElement; mission: Mission; state: State; build: (m: Mission) => Place; cast: Cast; tier?: TierName; /** Less movement: nothing idles, sways or shakes, and the camera cuts. */ still?: boolean }
interface Spark { mesh: Mesh; v: Vector3; life: number; total: number; fall: number }

export class BoardView {
  readonly clock = new Clock()
  readonly stage: SceneStage
  private readonly place: Place
  private readonly people = new Map<string, Person>()
  private ghost: Rig | null = null
  /** What lies on the floor. */
  readonly ground: GroundView
  private readonly tiles = new Map<string, Mesh<PlaneGeometry, MeshBasicMaterial>>()
  private readonly marks = new Map<string, Texture>()
  private readonly sparks: Spark[] = []
  private readonly dot = new BoxGeometry(0.06, 0.06, 0.06)
  private readonly flare = glow('#ffffff')
  private readonly plate = painted(14, 20, (r) => { r(1, 0, 12, 14, '#c9737a'); r(2, 14, 10, 3, '#c9737a'); r(4, 17, 6, 2, '#a8545c'); r(1, 0, 12, 1, '#f0b0ae'); r(1, 0, 1, 14, '#f0b0ae'); r(3, 3, 8, 1, '#ffd9cf'); r(6, 5, 2, 8, '#ffd9cf') })
  private readonly arc: Texture
  private readonly left = new Map<string, Mesh<PlaneGeometry, MeshBasicMaterial>>()
  private home!: View
  private view!: View
  private shaking = 0
  private raf = 0
  private last = 0
  private t = 0
  /** After every frame, so the page can move what it pins to someone's head. */
  onFrame: (() => void) | null = null

  private readonly canvas: HTMLCanvasElement
  /** As the board is now: a lift can move some of it. */
  private mission: Mission
  private readonly cast: Cast
  private readonly still: boolean
  constructor({ canvas, mission, state, build, cast, tier = 'medium', still = false }: BoardOptions) {
    this.canvas = canvas; this.mission = mission; this.cast = cast; this.still = still
    this.stage = new SceneStage({ canvas })
    this.place = build(mission)
    this.ground = new GroundView(mission, this.place.own)
    this.place.root.add(this.ground.group)
    this.stage.camera.fov = FOV
    const scene: LookScene = {
      id: mission.id, title: mission.id, root: this.place.root, figures: [], light: { ...NIGHT, ...this.place.light }, layers: {},
      cameras: { front: preset(), tactics: preset(), high: preset() }, update: () => {}, dispose: () => this.place.dispose(),
    }
    this.stage.mount(scene, { tier, life: { sway: false } })
    this.stage.presetCamera = false
    this.arc = painted(64, 64, (_, g) => { g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.arc(32, 40, 26, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); g.lineWidth = 3; g.globalAlpha = 0.5; g.beginPath(); g.arc(32, 44, 24, Math.PI * 1.1, Math.PI * 1.9); g.stroke() })
    for (const u of state.units) {
      const p: Person = ((setupOf(mission, u.id).fixed || !setupOf(mission, u.id).move) && this.place.stands?.(u)) || new Rig(mission, u, cast(u.id).cloth, false, cast(u.id).picture)
      p.still = still
      this.people.set(u.id, p)
      this.place.root.add(p.group)
    }
    this.resize()
    this.sync(state)
  }

  // --- Size, time and the camera

  resize() {
    this.stage.resize()
    const m = this.mission, points: Vector3[] = []
    // Every tile along the back, with somebody standing on it, and the front corners.
    for (let x = 0; x < widthOf(m); x += 1) for (const z of [0, depthOf(m) - 1]) for (const y of [0, heightAt(m, [x, z]) * LEVEL + 1.25]) {
      const p = spot(m, [x, z], y); points.push(new Vector3(p.x + (x ? 0.5 : -0.5), y, p.z + (z ? 0.5 : -0.5)))
    }
    // Wherever it rests now, by value: a pinch's or a plan's view is worked out from the board's each time.
    const wasHome = !this.view || JSON.stringify(this.view) === JSON.stringify(this.rest())
    this.home = fit(this.stage.camera, points, [0, 0, 0])
    if (wasHome) this.view = this.rest()
    this.look(this.view)
  }
  private look(view: View) {
    this.view = view
    place(this.stage.camera, view)
    this.stage.post.focus(view.distance)
  }
  start() {
    if (this.raf) return
    this.last = performance.now()
    let slow = 0
    const tick = (now: number) => {
      this.raf = requestAnimationFrame(tick)
      const ms = now - this.last
      // At rest, 30 frames a second is plenty and the phone stays cool. Anything moving gets every frame.
      if (ms < 30 && !this.clock.busy && !this.sparks.length) return
      // Drop post effects first. If the board still misses its frame budget, stop drawing shadow maps.
      // The controls and text stay at the phone's full resolution.
      slow = ms > 38 && ms < 2000 ? slow + Math.min(ms, 400) : Math.max(0, slow - ms)
      if (slow > 1500) {
        slow = 0
        if (this.stage.tier !== 'saver') {
          this.stage.useTier('saver')
          this.stage.apply()
        } else if (this.stage.life.shadows) {
          this.stage.life.shadows = false
          this.stage.apply()
        }
      }
      this.last = now
      void keepUp(ms, (part, draw) => this.step(part, draw), () => this.raf !== 0)
    }
    this.raf = requestAnimationFrame(tick)
  }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0 }
  /** One frame, by hand or by the loop. Whoever's only waiting for it to be over needn't have it drawn. */
  step(ms: number, draw = true) {
    const dt = ms / 1000
    this.t += dt
    this.clock.tick(ms)
    if (!this.still) this.place.live(this.t)
    const { camera } = this.stage
    for (const p of this.people.values()) p.step(camera, dt)
    this.ghost?.step(camera, dt)
    this.ground.step(camera, dt, this.still)
    for (const s of [...this.sparks]) {
      s.life -= dt * this.clock.speed
      s.v.y -= s.fall * dt; s.mesh.position.addScaledVector(s.v, dt)
      ;(s.mesh.material as MeshBasicMaterial).opacity = Math.max(0, s.life / s.total)
      if (s.life <= 0) { s.mesh.removeFromParent(); (s.mesh.material as MeshBasicMaterial).dispose(); this.sparks.splice(this.sparks.indexOf(s), 1) }
    }
    const pulse = this.still ? 1 : 0.72 + Math.sin(this.t * 4.2) * 0.28
    for (const m of this.tiles.values()) if (m.visible && (m.userData['kind'] === 'hint' || m.userData['kind'] === 'danger' || m.userData['kind'] === 'here')) m.material.opacity = pulse
    this.shaking = Math.max(0, this.shaking - dt * 3.4)
    place(camera, this.view)
    if (this.shaking > 0) { const k = this.shaking ** 2 * 0.22; camera.position.x += Math.sin(this.t * 91) * k; camera.position.y += Math.sin(this.t * 77 + 2) * k; camera.updateMatrixWorld() }
    if (draw) this.stage.render()
    this.onFrame?.()
  }
  shake(amount: number) { if (!this.still) this.shaking = Math.min(1, Math.max(this.shaking, amount)) }
  /** Moves the camera, or cuts to where it's going. */
  private travel(ms: number, to: (t: number) => View, ease: Ease): Promise<void> { return this.still ? (this.look(to(1)), this.clock.wait(Math.min(ms, 120))) : this.clock.tween(ms, (t) => this.look(to(t)), ease) }
  async cameraHome(ms = 420) { const to = this.rest(); if (this.view !== to) { const from = this.view; await this.travel(ms, (t) => between(from, to, t), smooth); this.look(to) } }
  /** How it's looked at between moments (RG22): the whole board, nearer in after a pinch, or the flat plan after a two-finger pull. */
  size: 'whole' | 'near' = 'whole'
  flat = false
  private rest(): View { return this.flat ? planView(this.home) : this.size === 'near' ? nearView(this.home) : this.home }
  /** A pinch: the board whole, or nearer in. */
  async zoom(near: boolean) { this.size = near ? 'near' : 'whole'; await this.cameraHome(320) }
  /** A two-finger pull: down to the flat plan, or back up. */
  async plan(on: boolean) { this.flat = on; await this.cameraHome(420) }
  /** Each raised tile's height, and where it is on the glass: what the flat plan writes on. */
  heights(): { key: string; x: number; y: number; level: number }[] {
    const m = this.mission, out: { key: string; x: number; y: number; level: number }[] = []
    for (let z = 0; z < depthOf(m); z += 1) for (let x = 0; x < widthOf(m); x += 1) { const level = heightAt(m, [x, z]); if (level) out.push({ key: `${x},${z}`, level, ...this.css(spot(m, [x, z])) }) }
    return out
  }
  /** Down beside the two of them, with whoever strikes on her own side of the frame. */
  async cameraStrike(a: string, b: string, ms = 380) {
    const p = this.person(a).group.position, q = this.person(b).group.position, mid = p.clone().add(q).multiplyScalar(0.5)
    const apart = p.distanceTo(q), across = q.x - p.x, away = q.z - p.z
    // Never far enough round to put the ledge or the warehouse between the camera and them.
    const swing = Math.abs(across) > Math.abs(away) ? 0 : (away * (p.x > 0 ? 1 : -1) < 0 ? 1 : -1) * STRIKE_VIEW.swing
    const to: View = { elevation: STRIKE_VIEW.elevation, azimuth: swing, distance: STRIKE_VIEW.distance + apart * 0.55, target: [mid.x, mid.y + 0.62, mid.z] }
    const from = this.view
    await this.travel(ms, (t) => between(from, to, t), out)
  }
  /** From close on what matters, back to the whole board. */
  async cameraReveal(r: Reveal) {
    const p = this.person(r.unit).group.position, [x, y, z] = r.from
    const near = (t: number): View => ({ elevation: r.elevation, azimuth: r.azimuth + t * 9, distance: r.distance, target: [p.x + x + t * r.drift, p.y + y, p.z + z] })
    this.look(near(0))
    if (this.still) await this.clock.wait(900)
    else await this.clock.tween(1500, (t) => this.look(near(t)), linear)
    const from = this.view
    const to = this.rest()
    await this.travel(1000, (t) => between(from, to, t), smooth)
    this.look(to)
  }
  /** In close on one person, for the moment that's hers. */
  async cameraOn(id: string, ms = 420) {
    const p = this.person(id).group.position, from = this.view
    const to: View = { elevation: 22, azimuth: p.x > 0 ? -10 : 10, distance: 7.6, target: [p.x, p.y + 0.85, p.z] }
    await this.travel(ms, (t) => between(from, to, t), out)
  }

  // --- Where things are on the screen

  private css(p: Vector3): { x: number; y: number } {
    const q = p.clone().project(this.stage.camera)
    return { x: ((q.x + 1) / 2) * this.canvas.clientWidth, y: ((1 - q.y) / 2) * this.canvas.clientHeight }
  }
  point(id: string, part?: Part) {
    const p = this.person(id)
    return this.css(p.group.position.clone().add(part ? p.part(part, this.stage.camera) : new Vector3(0, setupOf(this.mission, id).fixed ? 1.75 : 1.95, 0)))
  }
  tilePoint(tile: Tile) { return this.css(spot(this.mission, tile)) }
  /** The unit under a finger, else the tile. A tap that misses every tile takes the nearest one within a thumb. */
  pick(x: number, y: number, units: readonly string[]): { unit?: string; tile?: Tile } {
    let hit: { id: string; far: number } | null = null
    for (const id of units) {
      const p = this.person(id)
      if (p.kneels || !p.group.visible) continue
      const foot = this.css(p.group.position), head = this.point(id), tall = foot.y - head.y, wide = setupOf(this.mission, id).fixed ? tall * 0.5 : tall * 0.26
      if (x > foot.x - wide && x < foot.x + wide && y > head.y - 4 && y < foot.y + tall * 0.12) { const far = Math.hypot(x - foot.x, y - (foot.y + head.y) / 2); if (!hit || far < hit.far) hit = { id, far } }
    }
    let best: { tile: Tile; far: number } | null = null
    const m = this.mission
    for (let z = 0; z < depthOf(m); z += 1) for (let k = 0; k < widthOf(m); k += 1) {
      const c = this.tilePoint([k, z]), far = Math.hypot((x - c.x) * 0.8, (y - c.y) * 1.25)
      if (!best || far < best.far) best = { tile: [k, z], far }
    }
    const size = Math.abs(this.tilePoint([1, 0]).x - this.tilePoint([0, 0]).x)
    return { ...(hit && { unit: hit.id }), ...(best && best.far < Math.max(26, size * 0.75) && { tile: best.tile }) }
  }

  // --- The marks on the ground, and the ghost

  overlay(all: readonly Marked[]) {
    for (const t of this.tiles.values()) t.visible = false
    for (const { tile, kind } of all) {
      const k = `${keyOf(...tile)}|${kind === 'here' || kind === 'hint' ? 'top' : 'low'}`
      let t = this.tiles.get(k)
      if (!t) {
        t = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }))
        t.rotation.x = -Math.PI / 2
        t.position.copy(spot(this.mission, tile)); t.position.y += k.endsWith('top') ? 0.016 : 0.01
        t.renderOrder = 1
        this.place.root.add(t); this.tiles.set(k, t)
      }
      // Over any water, which would dull it.
      // A hint is drawn over whatever stands in front of it: the tile that wins is often behind the machine.
      t.material.depthTest = kind !== 'hint'; t.renderOrder = kind === 'hint' ? 4 : 3
      t.material.map = this.markFor(kind, tile); t.material.opacity = 1; t.material.needsUpdate = true
      t.userData['kind'] = kind; t.visible = true
    }
  }
  /** A mark, with the level on it while there's a choice to make about where to stand. */
  private markFor(kind: Mark, tile: Tile): Texture {
    const level = kind === 'reach' || kind === 'front' || kind === 'side' || kind === 'back' ? heightAt(this.mission, tile) : 0, key = `${kind}${level}`
    let t = this.marks.get(key)
    if (!t) { t = mark(kind, level); this.marks.set(key, t) }
    return t
  }
  /** Where she'd be, before she goes. */
  showGhost(state: State, id: string, tile: Tile | null, face: Dir, aiming: boolean) {
    this.ghost?.dispose(); this.ghost = null
    const real = this.person(id)
    if (!tile) { real.fade(1); return }
    const u = state.units.find((x) => x.id === id)!
    if (tile[0] === u.x && tile[1] === u.z) { real.fade(1); if (aiming) { real.face = face; real.pose = 'aim' } return }
    this.ghost = new Rig(this.mission, { ...u, face, charge: real.charge }, this.cast(id).cloth, true)
    this.ghost.belongs(sideOf(state, id), u.held)
    for (const p of real.broken) this.ghost.broken.add(p)
    this.ghost.pose = aiming ? 'aim' : 'stand'; this.ghost.refresh()
    this.ghost.group.position.copy(spot(this.mission, tile))
    this.place.root.add(this.ghost.group)
  }

  // --- People

  person(id: string): Person { const p = this.people.get(id); if (!p) throw new Error(`Nobody called ${id}`); return p }
  /** Straight to how things stand: on opening, after a rewind, and at the end of every turn. */
  sync(state: State) {
    this.mission = state.mission
    this.ghost?.dispose(); this.ghost = null
    for (const u of state.units) {
      const p = this.person(u.id)
      p.group.position.copy(spot(this.mission, at(u)))
      p.face = u.face; p.charge = u.charge; p.kneels = u.kneels; p.active = state.acting === u.id; p.pose = 'stand'
      p.told = { pinned: u.pinned, marked: u.marked > state.time, picked: state.duel?.whom === u.id, bared: u.bared > state.time, watching: !!u.watching }
      if (p instanceof Gate) p.health(u.hp.core / setupOf(this.mission, u.id).hp.core)
      if (p instanceof Rig) { p.belongs(sideOf(state, u.id), u.held); p.goes(false) }
      p.broken.clear()
      for (const part of ['left', 'right', 'legs'] as const) if (u.hp[part] <= 0) p.broken.add(part)
      p.fade(!u.here || (u.kneels && setupOf(this.mission, u.id).side === 'foe') ? 0 : u.hidden ? HIDDEN : 1)
      const shield = this.left.get(u.id)
      if (shield && !u.kneels) { this.gone(shield); this.left.delete(u.id) }
      if (p instanceof Machine) { p.barrel.visible = true; if (!p.broken.has('right')) { p.barrel.position.set(-0.08, 1.02, -0.34); p.barrel.rotation.set(0, 0, 0) } }
      p.refresh()
    }
    for (const c of state.cover) if (!this.place.crates.has(c.id)) this.place.wall(c.id, c.at)
    for (const [id, g] of this.place.crates) g.visible = state.cover.some((k) => k.id === id)
    this.ground.sync(state)
    this.place.sync(state)
    for (const { id, at } of this.place.elsewhere?.(state) ?? []) { const p = this.person(id); if (at) p.group.position.copy(at); else p.fade(0) }
  }
  pose(id: string, pose: Pose) { this.person(id).pose = pose }
  /** Whatever stands in front of someone who matters goes thin (RG22). */
  clear(front: readonly string[], seen: boolean) { for (const id of front) this.person(id).fade(seen ? 0.42 : 1) }
  async walk(id: string, path: readonly Tile[], each: () => void, lunge = 0) {
    const p = this.person(id)
    for (let i = 1; i < path.length; i += 1) {
      const a = spot(this.mission, path[i - 1]!), b = spot(this.mission, path[i]!), climb = b.y - a.y
      p.face = b.x > a.x ? 'E' : b.x < a.x ? 'W' : b.z > a.z ? 'S' : 'N'
      p.pose = i % 2 ? 'step-a' : 'step-b'
      each()
      const dash = i >= path.length - lunge
      if (dash) this.streak(id)
      await this.clock.tween(dash ? 85 : climb ? 250 : 165, (t) => { p.group.position.lerpVectors(a, b, t); p.group.position.y = a.y + climb * smooth(Math.min(1, t * 1.6)) + Math.sin(t * Math.PI) * (climb ? 0.26 : 0.05) }, linear)
    }
    p.pose = 'stand'
  }
  /** Somebody new steps in from the edge of the light. */
  async arrive(id: string, tile: Tile, each: () => void) {
    const p = this.person(id), to = spot(this.mission, tile), from = to.clone().add(new Vector3(to.x > 0 ? 1.4 : -1.4, 0, 0))
    p.face = to.x > 0 ? 'W' : 'E'; p.group.position.copy(from)
    for (let i = 0; i < 3; i += 1) {
      p.pose = i % 2 ? 'step-a' : 'step-b'; each()
      await this.clock.tween(190, (t) => { p.group.position.lerpVectors(from, to, (i + t) / 3); p.fade(Math.min(1, (i + t) / 1.5)) }, linear)
    }
    p.fade(1); p.pose = 'stand'
  }
  /** A step into it and back, for close work. */
  async lunge(id: string, target: string) {
    const p = this.person(id), from = p.group.position.clone(), to = from.clone().lerp(this.person(target).group.position, 0.36); to.y = from.y
    await this.clock.tween(90, (t) => p.group.position.lerpVectors(from, to, t), out)
    void this.clock.tween(260, (t) => p.group.position.lerpVectors(to, from, t), smooth)
  }
  /** In front of a crewmate, shield up, before it lands. She goes back once it has. */
  async stepIn(id: string, whom: string, by: string) {
    const p = this.person(id), home = p.group.position.clone(), hers = this.person(whom).group.position
    const to = hers.clone().add(this.person(by).group.position.clone().sub(hers).setY(0).normalize().multiplyScalar(0.55))
    this.streak(id)
    await this.clock.tween(150, (t) => p.group.position.lerpVectors(home, to, t), out)
    return async () => { await this.clock.tween(260, (t) => p.group.position.lerpVectors(to, home, t), smooth) }
  }
  private streak(id: string) { const at = this.person(id).group.position; for (let i = 0; i < 7; i += 1) this.bit(at.clone().add(new Vector3(0, 0.15 + i * 0.17, 0)), '#8df3ff', 0.7, new Vector3(0, 0.2, 0), 0.22 + i * 0.02, 0) }
  async knock(id: string, by: string, dull: boolean) {
    const p = this.person(id), from = p.group.position.clone(), push = from.clone().sub(this.person(by).group.position).setY(0).normalize().multiplyScalar(dull ? 0.05 : 0.15)
    p.tint(1); p.pose = 'hit'
    await this.clock.tween(240, (t) => { p.group.position.copy(from).addScaledVector(push, Math.sin(t * Math.PI)); p.tint(1 - t) }, out)
    p.group.position.copy(from); p.tint(0)
    if (p.pose === 'hit') p.pose = 'stand'
  }

  // --- What flies about

  bit(at: Vector3, colour: string, size: number, v: Vector3, life: number, fall: number) {
    const mesh = new Mesh(this.dot, new MeshBasicMaterial({ color: new Color(colour).multiplyScalar(1.6), transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }))
    mesh.position.copy(at); mesh.scale.setScalar(size)
    this.place.root.add(mesh)
    this.sparks.push({ mesh, v, life, total: life, fall })
  }
  burst(id: string, part: Part, colour: string, n: number, speed = 3) {
    const at = this.person(id).group.position.clone().add(this.person(id).part(part, this.stage.camera))
    for (let i = 0; i < n; i += 1) { const a = i * 2.399, up = 0.4 + ((i * 37) % 10) / 9; this.bit(at, colour, 0.4 + ((i * 13) % 7) / 6, new Vector3(Math.cos(a) * speed * 0.6, up * speed * 0.8, Math.sin(a) * speed * 0.6), 0.35 + ((i * 7) % 5) / 12, 9) }
  }
  flash(colour: string, size: number, at: Vector3) { return this.card(this.flare, colour, size, at) }
  private card(map: Texture, colour: string, size: number, at: Vector3, turn = 0) {
    const m = new Mesh(new PlaneGeometry(size, size), new MeshBasicMaterial({ map, color: colour, transparent: true, blending: AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false }))
    m.position.copy(at); m.quaternion.copy(this.stage.camera.quaternion); m.rotateZ(turn); m.renderOrder = 5
    this.place.root.add(m)
    return m
  }
  gone(m: Mesh<PlaneGeometry, MeshBasicMaterial>) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose() }
  /** A shot: the flash, the line it draws, and where it lands. */
  async tracer(from: string, to: string, part: Part, colour: string) {
    const { camera } = this.stage
    const a = this.person(from).group.position.clone().add(new Vector3(0, 0.86, 0)), b = this.person(to).group.position.clone().add(this.person(to).part(part, camera))
    const dir = b.clone().sub(a).normalize(); a.addScaledVector(dir, 0.45)
    const flash = this.card(this.flare, colour, 0.9, a)
    const line = new Mesh(new BoxGeometry(0.035, 0.035, 1), new MeshBasicMaterial({ color: new Color(colour).multiplyScalar(2), transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }))
    line.lookAt(dir); this.place.root.add(line)
    await this.clock.tween(75, (t) => { const head = a.clone().lerp(b, t), tail = a.clone().lerp(b, Math.max(0, t - 0.55)); line.position.copy(head).add(tail).multiplyScalar(0.5); line.lookAt(b); line.scale.z = Math.max(0.05, head.distanceTo(tail)); flash.material.opacity = 1 - t * 0.6 }, linear)
    line.removeFromParent(); line.geometry.dispose(); line.material.dispose()
    void this.clock.tween(110, (t) => { flash.material.opacity = 0.4 * (1 - t) }).then(() => this.gone(flash))
  }
  slash(target: string, part: Part, colour: string) {
    const p = this.person(target).group.position.clone().add(this.person(target).part(part, this.stage.camera)), m = this.card(this.arc, colour, 1.9, p, -0.7)
    void this.clock.tween(230, (t) => { m.scale.setScalar(0.6 + t * 0.7); m.material.opacity = 1 - t ** 2; m.rotateZ(-0.05) }, out).then(() => this.gone(m))
  }
  impact(target: string, part: Part, colour: string, size: number) {
    const m = this.card(this.flare, colour, size, this.person(target).group.position.clone().add(this.person(target).part(part, this.stage.camera)))
    void this.clock.tween(130, (t) => { m.material.opacity = 0.85 * (1 - t) ** 2; m.scale.setScalar(0.7 + t * 0.6) }, linear).then(() => this.gone(m))
  }
  /** What was telling her to goes out of her. She puts down what she's carrying, gets up, and goes home (`fateOf`). */
  async goesHome(id: string, leaves: boolean) {
    const p = this.person(id), from = p.group.position.clone()
    for (let i = 0; i < 16; i += 1) this.bit(from.clone().add(new Vector3(Math.sin(i * 2.4) * 0.14, 1.05 + (i % 4) * 0.05, 0.08)), i % 3 ? '#ff9f8a' : '#ffe9c4', 0.5, new Vector3(Math.sin(i * 1.7) * 0.3, 0.9 + (i % 5) * 0.2, 0), 0.7 + (i % 4) * 0.12, -0.3)
    await this.clock.wait(260)
    if (p instanceof Rig) p.goes(true)
    if (leaves) this.drop(id)
    p.kneels = false; p.pose = 'stand'; p.face = from.x < 0 ? 'W' : 'E'
    await this.clock.wait(180)
    const away = from.x < 0 ? -1 : 1
    await this.clock.tween(520, (t) => { p.group.position.x = from.x + away * t * 0.9; p.pose = Math.floor(t * 4) % 2 ? 'step-a' : 'step-b'; p.fade(1 - t * t) }, linear)
    p.group.position.copy(from); p.kneels = true
  }
  /** A machine, or a Queen: the Choir's own come apart into light, and what you left whole stays on the tile. */
  async light(id: string, leaves: boolean) {
    const p = this.person(id), at = p.group.position.clone()
    for (let i = 0; i < 34; i += 1) this.bit(at.clone().add(new Vector3(Math.sin(i * 2.4) * 0.3, 0.2 + (i % 9) * 0.12, Math.cos(i * 2.4) * 0.15)), i % 3 ? '#ffe9c4' : '#ff9f8a', 0.6 + (i % 4) * 0.2, new Vector3(Math.sin(i * 1.7) * 0.25, 0.9 + (i % 6) * 0.22, 0), 1.1 + (i % 5) * 0.16, -0.5)
    await this.clock.tween(620, (t) => { p.tint(t * 0.9); p.fade(1 - t) }, smooth)
    p.tint(0)
    if (leaves) this.drop(id)
  }
  private drop(id: string) {
    const m = new Mesh(new PlaneGeometry(0.42, 0.62), new MeshBasicMaterial({ map: this.plate, transparent: true, depthWrite: false }))
    m.rotation.set(-Math.PI / 2, 0, 0.5); m.position.copy(this.person(id).group.position); m.position.y += 0.03
    this.place.root.add(m); this.left.set(id, m)
  }
  /** Somebody lights up: a Charge earned, or a crewmate joining in. */
  flareUp(id: string, colour: string) {
    const m = this.card(this.flare, colour, 1.6, this.person(id).group.position.clone().add(new Vector3(0, 0.2, 0)))
    void this.clock.tween(420, (t) => { m.material.opacity = 0.9 * (1 - t); m.scale.setScalar(0.5 + t) }, out).then(() => this.gone(m))
  }

  // --- The cannon

  heat(level: number) { for (const c of this.mission.counts) { const p = this.person(c.unit); if (p instanceof Machine || p instanceof Rig) p.heatTo = level } }
  /** The arm comes off: it drops, bounces once, and lies there. */
  async armFalls(id: string) {
    const m = this.person(id)
    if (!(m instanceof Machine)) return
    const { barrel } = m, y = barrel.position.y
    await this.clock.tween(420, (t) => { barrel.position.y = y - (y - 0.16) * t * t; barrel.rotation.z = t * 0.1; barrel.rotation.y = -t * 0.12 }, linear)
    this.shake(0.7)
    await this.clock.tween(220, (t) => { barrel.position.y = 0.16 + Math.sin(t * Math.PI) * 0.12; barrel.rotation.z = 0.1 * (1 - t) }, linear)
  }
  /** A big attack down a line: it draws breath, and then the whole line's lit. */
  async beam(id: string, tiles: readonly Tile[]) {
    const p = this.person(id), last = tiles.at(-1)
    if (!last) return
    await this.clock.tween(480, (t) => { if (p instanceof Rig) p.heatTo = 1 + t }, linear)
    const from = p.group.position.clone().add(new Vector3(0, 0.8, 0)), to = spot(this.mission, last).add(new Vector3(0, 0.5, 0)), mid = from.clone().add(to).multiplyScalar(0.5)
    const m = new Mesh(new BoxGeometry(0.5, 0.5, from.distanceTo(to)), new MeshBasicMaterial({ color: new Color('#ffe2a0').multiplyScalar(2.4), transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }))
    m.position.copy(mid); m.lookAt(to); this.place.root.add(m)
    p.tint(1); this.shake(1); this.clock.freeze(90)
    for (const t of tiles) for (let i = 0; i < 4; i += 1) this.bit(spot(this.mission, t).add(new Vector3(0, 0.3, 0)), '#ffb14d', 0.8, new Vector3(Math.cos(i * 2.4) * 1.6, 1.4 + i * 0.4, Math.sin(i * 2.4) * 1.6), 0.6, 8)
    await this.clock.tween(420, (t) => { m.scale.set(1 - t, 1 - t, 1); m.material.opacity = 1 - t; p.tint(1 - t) }, out)
    p.tint(0)
    m.removeFromParent(); m.geometry.dispose(); m.material.dispose()
    if (p instanceof Rig) p.heatTo = 0
  }
  /** Off the ground, over everything, and down where she says. */
  async leapTo(id: string, tile: Tile) {
    const p = this.person(id), a = p.group.position.clone(), b = spot(this.mission, tile)
    p.pose = 'step-a'; this.streak(id)
    await this.clock.tween(460, (t) => { p.group.position.lerpVectors(a, b, t); p.group.position.y += Math.sin(t * Math.PI) * 2.6 }, linear)
    p.group.position.copy(b); p.pose = 'aim'; this.shake(0.8); this.clock.freeze(50)
  }
  /** Two of them change places in a blink. */
  async trade(a: string, b: string) {
    const p = this.person(a).group.position, q = this.person(b).group.position, from = p.clone(), to = q.clone()
    this.streak(a); this.streak(b)
    await this.clock.tween(260, (t) => { p.lerpVectors(from, to, t); q.lerpVectors(to, from, t) }, smooth)
    p.copy(to); q.copy(from); this.streak(a); this.streak(b)
  }
  /** Light over some tiles: a field, or a row about to be hit. */
  wash(tiles: readonly Tile[], colour: string) { for (const t of tiles) { const f = this.card(this.flare, colour, 1.5, spot(this.mission, t).add(new Vector3(0, 0.3, 0))); void this.clock.tween(700, (k) => { f.material.opacity = 0.8 * (1 - k); f.scale.setScalar(0.7 + k * 0.6) }).then(() => this.gone(f)) } }
  /** A wall comes up out of the floor. */
  async walls(state: State) {
    for (const c of state.cover) if (!this.place.crates.has(c.id)) { const g = this.place.wall(c.id, c.at), y = g.position.y; await this.clock.tween(260, (t) => { g.position.y = y - 0.8 * (1 - t) }, out); this.shake(0.3) }
  }
  /** What was behind something isn't any more. */
  coverGoes(id: string) {
    const g = this.place.crates.get(id)
    if (!g?.visible) return
    g.visible = false
    for (let i = 0; i < 12; i += 1) this.bit(g.position.clone().add(new Vector3(0, 0.3, 0)), i % 3 ? '#c99a62' : '#ffe9c4', 0.7, new Vector3(Math.cos(i * 2.4) * 1.6, 1.1 + (i % 4) * 0.4, Math.sin(i * 2.4) * 1.6), 0.5, 7)
  }
  /** What was standing there wasn't her: it goes out, and she's over there. */
  async decoy(id: string, at: Tile) {
    const p = this.person(id)
    this.flareUp(id, '#c79bff'); p.fade(0.2)
    await this.clock.wait(180)
    p.group.position.copy(spot(this.mission, at)); this.streak(id); p.fade(1)
  }
  /** Two rounds down, and the ship has her. She'll be at dinner. */
  async liftsOut(id: string) { const p = this.person(id), y = p.group.position.y; this.flareUp(id, '#8df3ff'); await this.clock.tween(620, (t) => { p.group.position.y = y + t * t * 2.4; p.fade(1 - t) }, smooth) }
  /** A shell goes up from her back and comes down over there. */
  async shell(id: string, at: Tile, tiles: readonly Tile[]) {
    const a = this.person(id).group.position.clone().add(new Vector3(0, 1.3, 0)), b = spot(this.mission, at), m = this.card(this.flare, '#ffcf7a', 0.7, a)
    await this.clock.tween(620, (t) => { m.position.lerpVectors(a, b, t); m.position.y += Math.sin(t * Math.PI) * 3.2; m.quaternion.copy(this.stage.camera.quaternion) }, linear)
    this.gone(m); this.shake(0.9); this.clock.freeze(60)
    for (const t of tiles) { const f = this.card(this.flare, '#ffb14d', 1.7, spot(this.mission, t).add(new Vector3(0, 0.35, 0))); void this.clock.tween(320, (k) => { f.material.opacity = 1 - k; f.scale.setScalar(0.6 + k) }).then(() => this.gone(f)); for (let i = 0; i < 5; i += 1) this.bit(spot(this.mission, t), '#ffb14d', 0.8, new Vector3(Math.cos(i * 2.4) * 1.5, 1.8, Math.sin(i * 2.4) * 1.5), 0.5, 8) }
    await this.clock.wait(140)
  }
  /** Shoved: she slides with her heels down, drops if there's a drop, and stops dead if somebody's there. */
  async shove(id: string, path: readonly Tile[], into: string | null) {
    const p = this.person(id)
    p.pose = 'hit'
    for (let i = 1; i < path.length; i += 1) { const a = spot(this.mission, path[i - 1]!), b = spot(this.mission, path[i]!); await this.clock.tween(130, (t) => { p.group.position.lerpVectors(a, b, t); p.group.position.y = a.y + (b.y - a.y) * t * t }, linear); if (b.y < a.y) this.shake(0.6) }
    if (into) { const at = p.group.position.clone(), to = at.clone().lerp(this.person(into).group.position, 0.35); this.shake(0.5); await this.clock.tween(180, (t) => p.group.position.lerpVectors(at, to, Math.sin(t * Math.PI)), linear); p.group.position.copy(at) }
    p.pose = 'stand'
  }
  /** She's had enough: she backs off and is gone. */
  async leaves(id: string) { const p = this.person(id), a = p.group.position.clone(); await this.clock.tween(620, (t) => { p.group.position.x = a.x + t * 1.6; p.group.position.y = a.y + t * t * 1.2; p.fade(1 - t) }, smooth) }
  changes(change: string) { return this.place.changes?.(this, change) ?? Promise.resolve() }
  uses(what: string) { return this.place.uses?.(this, what) ?? Promise.resolve() }
  /** How a count lands, and how the fight ends, are the place's own. */
  blow(sounds: Sounds) { return this.place.blow?.(this, sounds) ?? Promise.resolve() }
  ends(ending: Ending, sounds: Sounds) { return this.place.ends?.(this, ending, sounds) ?? Promise.resolve() }
  /** Something's been picked up. */
  found(state: State) { this.place.sync(state) }
  /** Her Collar goes out. It drops off her, and what she was made to carry goes with it. */
  async opens(id: string, state: State) {
    const p = this.person(id)
    if (!(p instanceof Rig)) return
    const at = p.group.position.clone().add(new Vector3(0, 0.98, 0))
    await p.unlock(this.clock)
    p.belongs(sideOf(state, id), false)
    for (let i = 0; i < 18; i += 1) this.bit(at, i % 2 ? '#ff6a5a' : '#ffe9c4', 0.6, new Vector3(Math.cos(i * 2.4) * 1.5, 0.6 + (i % 5) * 0.3, Math.sin(i * 2.4) * 1.1), 0.5 + (i % 4) * 0.1, 7)
    this.flareUp(id, '#8dffb8')
    this.place.sync(state)
  }

  dispose() {
    this.stop(); this.clock.clear(); this.onFrame = null
    this.ghost?.dispose(); this.ground.dispose()
    for (const p of this.people.values()) p.dispose()
    for (const t of this.tiles.values()) { t.geometry.dispose(); t.material.dispose() }
    for (const t of this.marks.values()) t.dispose()
    for (const s of this.sparks) (s.mesh.material as MeshBasicMaterial).dispose()
    for (const m of this.left.values()) this.gone(m)
    this.dot.dispose(); this.flare.dispose(); this.arc.dispose(); this.plate.dispose()
    this.stage.dispose()
  }
}

/** LookStage wants a preset for each camera family; `view.ts` places the camera instead. */
export const preset = () => ({ label: 'Board', target: [0, 0, 0] as const, elevation: 41, azimuth: 0, distance: 24, fov: FOV })
