// The battle board on uma-stage's look path (LR8): the port, everyone on it, the marks on the ground, and the camera. It
// decides nothing. The director tells it what happened, and it shows that on its own clock.
import { AdditiveBlending, BoxGeometry, Color, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3, type Texture } from 'three'
import { LookStage, type LookAssets, type LookScene, type SceneLight, type TierName } from '@luismlorenzana/uma-stage/look'
import { at, depthOf, heightAt, keyOf, setupOf, widthOf, type Dir, type Mission, type Part, type State, type Tile } from '@cyber/rpg'
import { back as overshoot, Clock, linear, out, smooth } from './clock'
import { glow, mark, painted, type Mark } from './paint'
import { Machine, Rig, type Person } from './people'
import type { Pose } from './pixels'
import { buildPort, LEVEL, spot, type Port } from './port'
import { between, fit, FOV, place, STRIKE_VIEW, type View } from '../view'

const NIGHT: SceneLight = {
  key: { colour: '#b9d3ff', intensity: 1.9, from: [-9, 15, 6], to: [0, 0, 0], box: 11 },
  hemi: { sky: '#7391c4', ground: '#3a3147', intensity: 1.6 },
  fog: { colour: '#14233a', density: 0.012 },
  sky: ['#060a14', '#101d36', '#2c3a5e', '#5a4a6a'],
  exposure: 1.2,
  post: { bloomStrength: 0.42, bloomThreshold: 0.86, bloomRadius: 0.5, vignette: 0.34, saturation: 1.12, contrast: 1.12, split: 0.16, aperture: 0.00055, maxblur: 0.006, aberration: 0.0016 },
  rim: { strength: 0.9, dir: [-0.6, 0.8], colour: '#a8dcff' },
}
/** Where the lift ends up: gone up, or a floor down on its brakes. */
const LIFTED = 3.4, DROPPED = -0.95
const NO_ASSETS: LookAssets = { index: () => Promise.reject(new Error('No pack')), kit: () => Promise.reject(new Error('No pack')), sprite: () => Promise.resolve(null) }

export interface Marked { tile: Tile; kind: Mark }
interface Spark { mesh: Mesh; v: Vector3; life: number; total: number; fall: number }

export class BoardView {
  readonly clock = new Clock()
  readonly stage: LookStage
  private readonly port: Port
  private readonly people = new Map<string, Person>()
  private ghost: Rig | null = null
  private readonly tiles = new Map<string, Mesh<PlaneGeometry, MeshBasicMaterial>>()
  private readonly marks = new Map<Mark, Texture>()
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

  constructor(private readonly canvas: HTMLCanvasElement, private readonly mission: Mission, state: State, tier: TierName) {
    this.stage = new LookStage({ canvas, assets: NO_ASSETS })
    this.port = buildPort(mission)
    this.stage.camera.fov = FOV
    const scene: LookScene = {
      id: mission.id, title: mission.id, root: this.port.root, figures: [], light: NIGHT, layers: {},
      cameras: { front: preset(), tactics: preset(), high: preset() }, update: () => {}, dispose: () => this.port.dispose(),
    }
    this.stage.mount(scene, { tier, life: { sway: false } })
    this.stage.presetCamera = false
    for (const kind of ['reach', 'front', 'side', 'back', 'here', 'danger', 'hint'] as const) this.marks.set(kind, mark(kind))
    this.arc = painted(64, 64, (_, g) => { g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.arc(32, 40, 26, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); g.lineWidth = 3; g.globalAlpha = 0.5; g.beginPath(); g.arc(32, 44, 24, Math.PI * 1.1, Math.PI * 1.9); g.stroke() })
    for (const u of state.units) {
      const p: Person = setupOf(mission, u.id).fixed ? new Machine(u) : new Rig(mission, u)
      this.people.set(u.id, p)
      this.port.root.add(p.group)
    }
    this.resize()
    this.sync(state)
  }

  // --- Size, time and the camera

  resize() {
    this.stage.resize()
    const m = this.mission, points: Vector3[] = []
    for (const x of [0, widthOf(m) - 1]) for (const z of [0, depthOf(m) - 1]) for (const y of [0, heightAt(m, [x, z]) * LEVEL + 1.2]) {
      const p = spot(m, [x, z], y); points.push(new Vector3(p.x + (x ? 0.5 : -0.5), y, p.z + (z ? 0.5 : -0.5)))
    }
    const wasHome = !this.view || this.view === this.home
    this.home = fit(this.stage.camera, points, [0, 0, 0])
    if (wasHome) this.view = this.home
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
      // A phone that can't hold 30 for a second and a half drops the post effects, once, and keeps its pace.
      slow = ms > 38 && ms < 400 ? slow + ms : Math.max(0, slow - ms)
      if (slow > 1500 && this.stage.tier !== 'saver') { slow = 0; this.stage.useTier('saver'); this.stage.apply() }
      this.step(Math.min(50, ms)); this.last = now
    }
    this.raf = requestAnimationFrame(tick)
  }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0 }
  /** One frame, by hand or by the loop. */
  step(ms: number) {
    const dt = ms / 1000
    this.t += dt
    this.clock.tick(ms)
    this.port.live(this.t)
    const { camera } = this.stage
    for (const p of this.people.values()) p.step(camera, dt)
    this.ghost?.step(camera, dt)
    for (const s of [...this.sparks]) {
      s.life -= dt * this.clock.speed
      s.v.y -= s.fall * dt; s.mesh.position.addScaledVector(s.v, dt)
      ;(s.mesh.material as MeshBasicMaterial).opacity = Math.max(0, s.life / s.total)
      if (s.life <= 0) { s.mesh.removeFromParent(); (s.mesh.material as MeshBasicMaterial).dispose(); this.sparks.splice(this.sparks.indexOf(s), 1) }
    }
    const pulse = 0.72 + Math.sin(this.t * 4.2) * 0.28
    for (const m of this.tiles.values()) if (m.visible && (m.userData['kind'] === 'hint' || m.userData['kind'] === 'danger' || m.userData['kind'] === 'here')) m.material.opacity = pulse
    this.shaking = Math.max(0, this.shaking - dt * 3.4)
    place(camera, this.view)
    if (this.shaking > 0) { const k = this.shaking ** 2 * 0.22; camera.position.x += Math.sin(this.t * 91) * k; camera.position.y += Math.sin(this.t * 77 + 2) * k; camera.updateMatrixWorld() }
    this.stage.render()
    this.onFrame?.()
  }
  shake(amount: number) { this.shaking = Math.min(1, Math.max(this.shaking, amount)) }
  async cameraHome(ms = 420) { if (this.view !== this.home) { const from = this.view; await this.clock.tween(ms, (t) => this.look(between(from, this.home, t)), smooth); this.look(this.home) } }
  /** Down beside the two of them, with whoever strikes on her own side of the frame. */
  async cameraStrike(a: string, b: string, ms = 380) {
    const p = this.person(a).group.position, q = this.person(b).group.position, mid = p.clone().add(q).multiplyScalar(0.5)
    const apart = p.distanceTo(q), across = q.x - p.x, away = q.z - p.z
    // Never far enough round to put the ledge or the warehouse between the camera and them.
    const swing = Math.abs(across) > Math.abs(away) ? 0 : (away * (p.x > 0 ? 1 : -1) < 0 ? 1 : -1) * STRIKE_VIEW.swing
    const to: View = { elevation: STRIKE_VIEW.elevation, azimuth: swing, distance: STRIKE_VIEW.distance + apart * 0.55, target: [mid.x, mid.y + 0.62, mid.z] }
    const from = this.view
    await this.clock.tween(ms, (t) => this.look(between(from, to, t)), out)
  }
  /** The opening look at what matters: from close on the cannon, back to the whole board. */
  async cameraReveal() {
    const m = this.person('machine').group.position
    const near: View = { elevation: 14, azimuth: -16, distance: 9.5, target: [m.x - 1.4, 0.9, m.z] }
    this.look(near)
    await this.clock.tween(1500, (t) => this.look({ ...near, azimuth: -16 + t * 9, target: [m.x - 1.4 - t * 0.7, 0.9, m.z] }), linear)
    const from = this.view
    await this.clock.tween(1000, (t) => this.look(between(from, this.home, t)), smooth)
    this.look(this.home)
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
        this.port.root.add(t); this.tiles.set(k, t)
      }
      // A hint is drawn over whatever stands in front of it: the tile that wins is often behind the machine.
      t.material.depthTest = kind !== 'hint'; t.renderOrder = kind === 'hint' ? 4 : 1
      t.material.map = this.marks.get(kind)!; t.material.opacity = 1; t.material.needsUpdate = true
      t.userData['kind'] = kind; t.visible = true
    }
  }
  /** Where she'd be, before she goes. */
  showGhost(state: State, id: string, tile: Tile | null, face: Dir, aiming: boolean) {
    this.ghost?.dispose(); this.ghost = null
    const real = this.person(id)
    if (!tile) { real.fade(1); return }
    const u = state.units.find((x) => x.id === id)!
    if (tile[0] === u.x && tile[1] === u.z) { real.fade(1); if (aiming) { real.face = face; real.pose = 'aim' } return }
    this.ghost = new Rig(this.mission, { ...u, face, charge: real.charge }, true)
    for (const p of real.broken) this.ghost.broken.add(p)
    this.ghost.pose = aiming ? 'aim' : 'stand'; this.ghost.refresh()
    this.ghost.group.position.copy(spot(this.mission, tile))
    this.port.root.add(this.ghost.group)
  }

  // --- People

  person(id: string): Person { const p = this.people.get(id); if (!p) throw new Error(`Nobody called ${id}`); return p }
  /** Straight to how things stand: on opening, after a rewind, and at the end of every turn. */
  sync(state: State) {
    this.ghost?.dispose(); this.ghost = null
    for (const u of state.units) {
      const p = this.person(u.id)
      p.group.position.copy(spot(this.mission, at(u)))
      p.face = u.face; p.charge = u.charge; p.kneels = u.kneels; p.active = state.acting === u.id; p.pose = 'stand'
      p.broken.clear()
      for (const part of ['left', 'right', 'legs'] as const) if (u.hp[part] <= 0) p.broken.add(part)
      p.fade(u.kneels && setupOf(this.mission, u.id).side === 'foe' ? 0 : 1)
      const shield = this.left.get(u.id)
      if (shield && !u.kneels) { this.gone(shield); this.left.delete(u.id) }
      if (p instanceof Machine) { p.barrel.visible = true; if (!p.broken.has('right')) { p.barrel.position.set(-0.08, 1.02, -0.34); p.barrel.rotation.set(0, 0, 0) } }
      p.refresh()
    }
    for (const c of this.mission.cover) this.port.crates.get(c.id)!.visible = state.cover.some((k) => k.id === c.id)
    this.port.lift.position.y = !state.over ? 0 : state.over.won ? LIFTED : DROPPED
  }
  pose(id: string, pose: Pose) { this.person(id).pose = pose }
  /** Whatever stands in front of someone who matters goes thin (RG22). */
  clear(front: readonly string[], seen: boolean) { for (const id of front) this.person(id).fade(seen ? 0.42 : 1) }
  async walk(id: string, path: readonly Tile[], each: () => void) {
    const p = this.person(id)
    for (let i = 1; i < path.length; i += 1) {
      const a = spot(this.mission, path[i - 1]!), b = spot(this.mission, path[i]!), climb = b.y - a.y
      p.face = b.x > a.x ? 'E' : b.x < a.x ? 'W' : b.z > a.z ? 'S' : 'N'
      p.pose = i % 2 ? 'step-a' : 'step-b'
      each()
      await this.clock.tween(climb ? 250 : 165, (t) => { p.group.position.lerpVectors(a, b, t); p.group.position.y = a.y + climb * smooth(Math.min(1, t * 1.6)) + Math.sin(t * Math.PI) * (climb ? 0.26 : 0.05) }, linear)
    }
    p.pose = 'stand'
  }
  /** A step into it and back, for close work. */
  async lunge(id: string, target: string) {
    const p = this.person(id), from = p.group.position.clone(), to = from.clone().lerp(this.person(target).group.position, 0.36); to.y = from.y
    await this.clock.tween(90, (t) => p.group.position.lerpVectors(from, to, t), out)
    void this.clock.tween(260, (t) => p.group.position.lerpVectors(to, from, t), smooth)
  }
  async knock(id: string, by: string, dull: boolean) {
    const p = this.person(id), from = p.group.position.clone(), push = from.clone().sub(this.person(by).group.position).setY(0).normalize().multiplyScalar(dull ? 0.05 : 0.15)
    p.tint(1); p.pose = 'hit'
    await this.clock.tween(240, (t) => { p.group.position.copy(from).addScaledVector(push, Math.sin(t * Math.PI)); p.tint(1 - t) }, out)
    p.group.position.copy(from); p.tint(0)
    if (p.pose === 'hit') p.pose = 'stand'
  }

  // --- What flies about

  private bit(at: Vector3, colour: string, size: number, v: Vector3, life: number, fall: number) {
    const mesh = new Mesh(this.dot, new MeshBasicMaterial({ color: new Color(colour).multiplyScalar(1.6), transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }))
    mesh.position.copy(at); mesh.scale.setScalar(size)
    this.port.root.add(mesh)
    this.sparks.push({ mesh, v, life, total: life, fall })
  }
  burst(id: string, part: Part, colour: string, n: number, speed = 3) {
    const at = this.person(id).group.position.clone().add(this.person(id).part(part, this.stage.camera))
    for (let i = 0; i < n; i += 1) { const a = i * 2.399, up = 0.4 + ((i * 37) % 10) / 9; this.bit(at, colour, 0.4 + ((i * 13) % 7) / 6, new Vector3(Math.cos(a) * speed * 0.6, up * speed * 0.8, Math.sin(a) * speed * 0.6), 0.35 + ((i * 7) % 5) / 12, 9) }
  }
  private card(map: Texture, colour: string, size: number, at: Vector3, turn = 0) {
    const m = new Mesh(new PlaneGeometry(size, size), new MeshBasicMaterial({ map, color: colour, transparent: true, blending: AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false }))
    m.position.copy(at); m.quaternion.copy(this.stage.camera.quaternion); m.rotateZ(turn); m.renderOrder = 5
    this.port.root.add(m)
    return m
  }
  private gone(m: Mesh<PlaneGeometry, MeshBasicMaterial>) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose() }
  /** A shot: the flash, the line it draws, and where it lands. */
  async tracer(from: string, to: string, part: Part, colour: string) {
    const { camera } = this.stage
    const a = this.person(from).group.position.clone().add(new Vector3(0, 0.86, 0)), b = this.person(to).group.position.clone().add(this.person(to).part(part, camera))
    const dir = b.clone().sub(a).normalize(); a.addScaledVector(dir, 0.45)
    const flash = this.card(this.flare, colour, 0.9, a)
    const line = new Mesh(new BoxGeometry(0.035, 0.035, 1), new MeshBasicMaterial({ color: new Color(colour).multiplyScalar(2), transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }))
    line.lookAt(dir); this.port.root.add(line)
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
  /** One of the Choir's own comes apart into light (UC11), and what you left whole stays on the tile. */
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
    this.port.root.add(m); this.left.set(id, m)
  }
  /** Somebody lights up: a Charge earned, or a crewmate joining in. */
  flareUp(id: string, colour: string) {
    const m = this.card(this.flare, colour, 1.6, this.person(id).group.position.clone().add(new Vector3(0, 0.2, 0)))
    void this.clock.tween(420, (t) => { m.material.opacity = 0.9 * (1 - t); m.scale.setScalar(0.5 + t) }, out).then(() => this.gone(m))
  }

  // --- The cannon and the lift

  heat(level: number) { const m = this.people.get('machine'); if (m instanceof Machine) m.heatTo = level }
  /** The arm comes off: it drops, bounces once, and lies there. */
  async armFalls(id: string) {
    const m = this.person(id)
    if (!(m instanceof Machine)) return
    const { barrel } = m, y = barrel.position.y
    await this.clock.tween(420, (t) => { barrel.position.y = y - (y - 0.16) * t * t; barrel.rotation.z = t * 0.1; barrel.rotation.y = -t * 0.12 }, linear)
    this.shake(0.7)
    await this.clock.tween(220, (t) => { barrel.position.y = 0.16 + Math.sin(t * Math.PI) * 0.12; barrel.rotation.z = 0.1 * (1 - t) }, linear)
  }
  async liftGoes() { const { lift } = this.port; await this.clock.tween(2600, (t) => { lift.position.y = t * LIFTED }, (t) => t * t) }
  /** The count ran out. It drops a floor and its brakes hold; nobody in it is hurt (§5). */
  async liftDrops(fires: () => void) {
    const { lift } = this.port, m = this.people.get('machine') as Machine
    // It draws breath, everything holds still, and then it fires.
    await this.clock.tween(520, (t) => { m.heatTo = 1 + t * 1.6 }, linear)
    fires()
    m.tint(1)
    const at = lift.position.clone().add(new Vector3(0.6, 0.9, 0)), f = this.card(this.flare, '#ffcf7a', 5, at)
    const from = m.group.position.clone().add(new Vector3(-0.4, 1.02, -0.34)), beam = new Mesh(new BoxGeometry(from.distanceTo(at) + 0.6, 0.42, 0.42), new MeshBasicMaterial({ color: new Color('#ffe2a0').multiplyScalar(2.4), transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }))
    beam.position.copy(from).add(at).multiplyScalar(0.5); this.port.root.add(beam)
    void this.clock.tween(360, (t) => { beam.scale.set(1, 1 - t, 1 - t); beam.material.opacity = 1 - t }, out).then(() => { beam.removeFromParent(); beam.geometry.dispose(); beam.material.dispose() })
    this.clock.freeze(90)
    this.shake(1)
    void this.clock.tween(500, (t) => { f.material.opacity = 1 - t }).then(() => this.gone(f))
    for (let i = 0; i < 30; i += 1) this.bit(at, '#ffb14d', 0.8, new Vector3(Math.cos(i * 2.4) * 3, 1 + (i % 5) * 0.7, Math.sin(i * 2.4) * 3), 0.7, 8)
    await this.clock.wait(160)
    await this.clock.tween(380, (t) => { lift.position.y = DROPPED * t * t }, linear)
    this.shake(0.8)
    await this.clock.tween(300, (t) => { lift.position.y = DROPPED + Math.sin(t * Math.PI) * 0.12 }, overshoot)
    m.heatTo = 0
  }

  dispose() {
    this.stop(); this.clock.clear(); this.onFrame = null
    this.ghost?.dispose()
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
const preset = () => ({ label: 'Board', target: [0, 0, 0] as const, elevation: 41, azimuth: 0, distance: 24, fov: FOV })
