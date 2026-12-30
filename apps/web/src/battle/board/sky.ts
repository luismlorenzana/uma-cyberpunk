// The picket over the port, seen from your bridge: one ship side on, five parts you can break, and your own bow along the
// bottom of the glass. Same look path and same clock as the boards. It decides nothing.
import { AdditiveBlending, BoxGeometry, Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, PointLight, Vector3, type Texture } from 'three'
import { SceneStage, type LookScene, type TierName } from '@luismlorenzana/uma-stage/look'
import { SHIP_PARTS, type Flank, type Ship, type ShipAim, type ShipPart } from '@cyber/rules/battle'
import { between, FOV, place, type View } from '../view'
import { merge, workshop } from './builder'
import { Clock, linear, out, smooth } from './clock'
import { glow, painted, skyline, stream } from './paint'
import { NIGHT, preset } from './scene'

/** Far, near and alongside. Each keeps her clear of the panels. */
const VIEWS: readonly View[] = [
  { elevation: 5, azimuth: -13, distance: 50, target: [2, 0.2, 0] }, { elevation: 6, azimuth: -11, distance: 39, target: [1.6, 0.2, 0] }, { elevation: 3, azimuth: -7, distance: 27, target: [0.6, 0, 0] },
]
/** Where each part is, for shots, numbers and the page's labels. */
const AT: Readonly<Record<ShipAim, readonly [number, number, number]>> = { keel: [2.8, -1.45, 0.9], guns: [-5.5, 0.95, 1.3], relay: [-1.5, 3.2, 0], hangar: [0, -0.25, 1.6], tail: [3.6, 1.75, 1.1], engines: [6.7, 0.1, 0.5] }
/** Which way your sides are, across the glass. */
const ACROSS: Readonly<Record<Flank, number>> = { port: -3.1, bow: 0, starboard: 3.1 }
interface Spark { mesh: Mesh; v: Vector3; life: number; total: number }

export class SkyView {
  readonly clock = new Clock()
  readonly stage: SceneStage
  private readonly shop = workshop()
  private readonly ship = new Group()
  private readonly mine = new Group()
  private readonly guns: Group[] = []
  private readonly parts: Record<ShipPart, { whole: Group; wreck: Group; ember: PointLight }>
  private readonly wings: { g: Group; a: number }[] = []
  private readonly flames: Mesh<PlaneGeometry, MeshBasicMaterial>[] = []
  private readonly sparks: Spark[] = []
  private readonly dot = new BoxGeometry(0.1, 0.1, 0.1)
  private readonly flare: Texture = glow('#ffffff')
  private readonly clouds: Mesh<PlaneGeometry, MeshBasicMaterial>[] = []
  private view = VIEWS[0]!
  private flights = 0
  private push = 1
  private shaking = 0
  private raf = 0
  private last = 0
  private t = 0
  onFrame: (() => void) | null = null

  constructor(private readonly canvas: HTMLCanvasElement, tier: TierName) {
    this.stage = new SceneStage({ canvas })
    this.stage.camera.fov = FOV; this.stage.camera.far = 400
    const { root, still, box, plain, bright, lit, steel, dark, yellow } = this.shop
    const plate = lit(painted(64, 32, (r) => {
      const roll = stream(17)
      r(0, 0, 64, 32, '#4a3340'); for (let x = 0; x < 64; x += 16) { r(x, 0, 1, 32, '#6b4b57'); r(x + 15, 0, 1, 32, '#2a1c26') } for (let y = 0; y < 32; y += 11) r(0, y, 64, 1, '#33222d')
      for (let i = 0; i < 34; i += 1) r(Math.floor(roll() * 62), Math.floor(roll() * 31), 1 + Math.floor(roll() * 4), 1, roll() > 0.5 ? 'rgba(255,220,220,.07)' : 'rgba(0,0,0,.18)')
      for (let i = 0; i < 9; i += 1) r(3 + i * 7, 14, 2, 2, roll() > 0.35 ? '#ffcf83' : '#241820')
    })), red = plain('#9a3b37'), deep = plain('#2b1d29'), burnt = plain('#17131a', { emissive: '#ff5a2a', emissiveIntensity: 0.22 })

    // --- Her: a long hull, a blunt bow to the left, a tower, and everything you could shoot off
    const hull = new Group()
    box(10.6, 1.7, 2.6, plate, 0.4, 0, 0, hull); box(1.7, 1.3, 2.1, plate, -5.6, -0.05, 0, hull); box(1.3, 0.8, 1.5, plate, -7, -0.1, 0, hull); box(0.8, 0.4, 0.9, red, -7.9, -0.1, 0, hull)
    box(7, 0.8, 2, plate, 0.9, 1.2, 0, hull); box(1.7, 1.2, 1.5, deep, 1.6, 2.15, 0, hull); box(1.74, 0.24, 1.2, bright('#ffb35c'), 1.6, 2.35, 0.17, hull); box(1.2, 0.3, 1.1, red, 1.6, 2.9, 0, hull)
    box(10.7, 0.16, 2.66, red, 0.4, 0.5, 0, hull); box(9.4, 0.5, 1.5, deep, 0.2, -1.05, 0, hull); for (const x of [-3.4, -1.9, 2.4, 4]) box(0.5, 0.5, 0.2, deep, x, 0.05, 1.32, hull)
    for (const [x, c] of [[-8.2, '#ff5a4d'], [5.2, '#ff5a4d']] as const) box(0.16, 0.16, 0.16, bright(c), x, 0.35, 0.5, hull)
    merge(hull); this.ship.add(hull)
    const make = (id: ShipPart, build: (g: Group) => void, broken: (g: Group) => void) => {
      const whole = new Group(), wreck = new Group(), ember = new PointLight('#ff7a3a', 0, 7, 1.6), [x, y, z] = AT[id]
      build(whole); broken(wreck); merge(whole); merge(wreck); wreck.visible = false
      whole.position.set(x, y, z); wreck.position.set(x, y, z); ember.position.set(x, y + 0.3, z + 0.9)
      this.ship.add(whole, wreck, ember)
      return { whole, wreck, ember }
    }
    const scrap = (n: number, wide: number, high = 0.4) => (g: Group) => { const roll = stream(n * 71 + 3); for (let i = 0; i < n; i += 1) { const b = box(0.2 + roll() * 0.6, 0.1 + roll() * 0.3, 0.2 + roll() * 0.4, i % 3 ? burnt : dark, (roll() - 0.5) * wide, (roll() - 0.6) * high, (roll() - 0.5) * 0.7, g); b.rotation.set(roll(), roll(), roll() * 2) } }
    const barrel = (g: Group, x: number, y: number, long: number, r: number) => { const m = new Mesh(new CylinderGeometry(r, r * 1.2, long, 8), steel); m.rotation.x = Math.PI / 2; m.position.set(x, y, long / 2 + 0.3); g.add(m) }
    this.parts = {
      guns: make('guns', (g) => { box(1.7, 0.8, 1.1, red, 0, 0, 0, g); box(1.2, 0.3, 0.9, deep, 0, 0.5, 0, g); for (const x of [-0.45, 0.45]) barrel(g, x, 0.05, 1.7, 0.15) }, scrap(9, 1.7)),
      relay: make('relay', (g) => { box(0.16, 2, 0.16, steel, 0, -0.75, 0, g); const dish = new Mesh(new CylinderGeometry(0.85, 0.3, 0.3, 14), steel); dish.rotation.x = Math.PI / 2 - 0.35; dish.position.set(0, 0.1, 0.25); g.add(dish); box(0.14, 0.14, 0.5, yellow, 0, 0.15, 0.55, g); box(0.2, 0.2, 0.2, bright('#c79bff'), 0, 0.2, 0.85, g); for (const y of [-1, -0.5]) box(0.9, 0.08, 0.08, steel, 0, y, 0, g) }, (g) => { const m = box(0.16, 1, 0.16, burnt, 0.2, -1.2, 0, g); m.rotation.z = -0.7; scrap(4, 0.8, 0.2)(g) }),
      hangar: make('hangar', (g) => { box(3.1, 1.15, 0.24, deep, 0, 0, -0.24, g); box(2.8, 0.86, 0.06, bright('#ff9a4a'), 0, 0, -0.1, g); for (const x of [-0.7, 0.7]) box(0.5, 0.3, 0.16, dark, x, -0.18, 0, g); box(3.2, 0.14, 0.3, yellow, 0, 0.6, -0.12, g); box(3.2, 0.14, 0.3, yellow, 0, -0.6, -0.12, g) }, (g) => { box(3.1, 1.15, 0.24, dark, 0, 0, -0.24, g); scrap(10, 2.8, 1)(g) }),
      tail: make('tail', (g) => { box(1.2, 0.5, 0.9, red, 0, 0, -0.2, g); for (const x of [-0.25, 0.25]) barrel(g, x, 0.05, 1.1, 0.09) }, scrap(6, 1.1)),
      engines: make('engines', (g) => { box(1.1, 1.9, 2.3, deep, -0.5, -0.1, -0.5, g); for (const y of [-0.6, 0.35]) { box(0.7, 0.74, 1.8, steel, 0.25, y, -0.5, g); box(0.1, 0.5, 1.4, bright('#ff8a4a'), 0.62, y, -0.5, g) } }, (g) => { box(1.1, 1.9, 2.3, dark, -0.5, -0.1, -0.5, g); scrap(9, 1, 1.4)(g) }),
    }
    for (const y of [-0.5, 0.45]) { const f = new Mesh(new PlaneGeometry(4.4, 1.5), new MeshBasicMaterial({ map: this.flare, color: '#ff8a4a', transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false })); f.position.set(8.4, y, 0.1); this.flames.push(f); this.ship.add(f) }
    root.add(this.ship)

    // --- The night behind her: stars, the port far below, and cloud going past
    const stars = new MeshBasicMaterial({ map: painted(512, 256, (r) => { const roll = stream(5); for (let i = 0; i < 300; i += 1) { const b = roll(); r(Math.floor(roll() * 512), Math.floor(roll() * 256), b > 0.94 ? 2 : 1, 1, b > 0.9 ? '#fff4d8' : b > 0.5 ? 'rgba(190,215,255,.75)' : 'rgba(150,180,230,.35)') } }), transparent: true, fog: false, depthWrite: false })
    const above = new Mesh(new PlaneGeometry(150, 75), stars); above.position.set(0, 17, -62); still.add(above)
    const city = new MeshBasicMaterial({ map: skyline(23), transparent: true, fog: false }), below = new Mesh(new PlaneGeometry(120, 26), city); below.position.set(4, -15.5, -48); still.add(below)
    const lights = new MeshBasicMaterial({ map: painted(256, 128, (r) => { const roll = stream(9); r(0, 0, 256, 128, '#0a1322'); for (let i = 0; i < 900; i += 1) { const x = Math.floor(roll() * 64) * 4, y = Math.floor(roll() * 32) * 4; r(x + (roll() > 0.7 ? 1 : 0), y, roll() > 0.8 ? 3 : 1, 1, ['#ffcf83', '#ffcf83', '#7fd8ea', '#ff9fb8', '#c98a4a'][Math.floor(roll() * 5)]!) } }), fog: false, toneMapped: false })
    lights.color.setScalar(0.55)
    const floor = new Mesh(new PlaneGeometry(190, 90), lights); floor.rotation.x = -Math.PI / 2; floor.position.set(0, -20, -20); still.add(floor)
    this.shop.materials.push(stars, city, lights); this.shop.textures.push(stars.map!, city.map!, lights.map!)
    const puff = painted(128, 32, (_, g) => { const roll = stream(31); for (let i = 0; i < 26; i += 1) { const x = 14 + roll() * 100, y = 11 + roll() * 10, k = 5 + roll() * 10, c = g.createRadialGradient(x, y, 1, x, y, k); c.addColorStop(0, 'rgba(170,190,225,.16)'); c.addColorStop(1, 'rgba(170,190,225,0)'); g.fillStyle = c; g.fillRect(0, 0, 128, 32) } })
    this.shop.textures.push(puff)
    for (const [y, z, wide, a] of [[-6.4, -9, 46, 0.55], [7.5, -22, 60, 0.4], [-9, -20, 70, 0.7]] as const) { const m = new MeshBasicMaterial({ map: puff, transparent: true, opacity: a, depthWrite: false, fog: false }), c = new Mesh(new PlaneGeometry(wide, wide / 5), m); c.position.set(z * 2, y, z); c.userData['fast'] = 0.5 + (z + 24) * 0.05; this.shop.materials.push(m); this.clouds.push(c); root.add(c) }

    // --- Yours: the top of your own bow, which goes wherever the camera does
    const mineHull = plain('#33495c'), trim = plain('#59d9f0', { emissive: '#59d9f0', emissiveIntensity: 0.7 }), bow = new Group()
    box(7.6, 0.5, 1.6, mineHull, 0, -2.02, 0.4, bow); box(4.4, 0.34, 1.4, mineHull, 0, -1.76, -0.3, bow); box(4.5, 0.03, 0.05, trim, 0, -1.6, -0.9, bow); merge(bow); this.mine.add(bow)
    for (const x of [-1.45, 1.45]) { const g = new Group(); box(0.5, 0.22, 0.5, steel, 0, 0, 0, g); for (const k of [-0.11, 0.11]) { const b = new Mesh(new CylinderGeometry(0.035, 0.045, 0.9, 8), steel); b.rotation.x = -Math.PI / 2 + 0.34; b.position.set(k, 0.16, -0.5); g.add(b) } g.position.set(x, -1.5, -0.4); this.guns.push(g); this.mine.add(g) }
    root.add(this.mine)
    this.shop.set()

    const scene: LookScene = { id: 'picket', title: 'picket', root, figures: [], light: { ...NIGHT, sky: ['#04070f', '#0a1530', '#1a2750', '#3a3563'], fog: { colour: '#0d1830', density: 0.002 }, post: { ...NIGHT.post!, aperture: 0.00012, maxblur: 0.0025, vignette: 0.3 }, key: { colour: '#dfe9ff', intensity: 4.4, from: [-14, 16, 20], to: [0, 0, 0], box: 14 }, hemi: { sky: '#8ba4dd', ground: '#c98a5a', intensity: 3.2 } }, layers: {}, cameras: { front: preset(), tactics: preset(), high: preset() }, update: () => {}, dispose: () => this.shop.dispose() }
    this.stage.mount(scene, { tier, life: { sway: false } })
    this.stage.presetCamera = false
    this.resize()
  }

  resize() { this.stage.resize(); this.look(this.view) }
  private look(v: View) { this.view = v; place(this.stage.camera, v); this.stage.post.focus(v.distance) }
  start() {
    if (this.raf) return
    this.last = performance.now()
    const tick = (now: number) => {
      this.raf = requestAnimationFrame(tick)
      if (now - this.last < 30 && !this.clock.busy && !this.sparks.length) return
      this.step(Math.min(50, now - this.last)); this.last = now
    }
    this.raf = requestAnimationFrame(tick)
  }
  step(ms: number) {
    const dt = ms / 1000, { camera } = this.stage
    this.t += dt
    this.clock.tick(ms)
    this.ship.position.y = Math.sin(this.t * 0.7) * 0.12; this.ship.rotation.z = Math.sin(this.t * 0.5) * 0.008
    for (const c of this.clouds) { c.position.x += dt * (c.userData['fast'] as number); if (c.position.x > 48) c.position.x = -48 }
    this.flames.forEach((f, i) => { f.material.opacity = this.parts.engines.whole.visible ? (0.55 + Math.sin(this.t * 21 + i * 2) * 0.14) * Math.min(1.5, this.push) : 0; f.scale.set(this.push, 1, 1); f.position.x = 7.4 + this.push })
    for (const p of SHIP_PARTS) this.parts[p].ember.intensity = this.parts[p].wreck.visible ? 7 + Math.sin(this.t * 13 + p.length * 3) * 3 : 0
    if (Math.floor(this.t * 5) !== Math.floor((this.t - dt) * 5)) for (const p of SHIP_PARTS) if (this.parts[p].wreck.visible) this.bit(this.where(p).add(new Vector3(Math.sin(this.t * 7) * 0.4, 0.2, 0)), this.t % 1 > 0.5 ? '#ff9a4a' : '#8a6a70', 1.3, new Vector3(0.9, 0.7, 0), 1.1)
    for (const w of this.wings) { w.a += dt * 1.1; w.g.position.set(Math.cos(w.a) * 6.4, 1 + Math.sin(w.a * 1.7) * 1.4 - 0.8, 5 + Math.sin(w.a) * 4); w.g.rotation.set(0, -w.a - Math.PI / 2, Math.sin(w.a) * 0.4) }
    for (const s of [...this.sparks]) { s.life -= dt; s.mesh.position.addScaledVector(s.v, dt); (s.mesh.material as MeshBasicMaterial).opacity = Math.max(0, s.life / s.total); if (s.life <= 0) { s.mesh.removeFromParent(); (s.mesh.material as MeshBasicMaterial).dispose(); this.sparks.splice(this.sparks.indexOf(s), 1) } }
    this.shaking = Math.max(0, this.shaking - dt * 3)
    place(camera, this.view)
    if (this.shaking) { const k = this.shaking ** 2 * this.view.distance * 0.012; camera.position.x += Math.sin(this.t * 91) * k; camera.position.y += Math.sin(this.t * 77 + 2) * k; camera.updateMatrixWorld() }
    this.mine.position.copy(camera.position); this.mine.quaternion.copy(camera.quaternion); this.mine.translateZ(-9.4); this.mine.translateY(Math.sin(this.t * 0.9) * 0.02)
    this.stage.render()
    this.onFrame?.()
  }
  shake(n: number) { this.shaking = Math.min(1, Math.max(this.shaking, n)) }
  private bit(at: Vector3, colour: string, size: number, v: Vector3, life: number) {
    const mesh = new Mesh(this.dot, new MeshBasicMaterial({ color: new Color(colour).multiplyScalar(1.5), transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }))
    mesh.position.copy(at); mesh.scale.setScalar(size); this.shop.root.add(mesh); this.sparks.push({ mesh, v, life, total: life })
  }
  private card(colour: string, size: number, at: Vector3) {
    const m = new Mesh(new PlaneGeometry(size, size), new MeshBasicMaterial({ map: this.flare, color: colour, transparent: true, blending: AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false }))
    m.position.copy(at); m.quaternion.copy(this.stage.camera.quaternion); m.renderOrder = 5; this.shop.root.add(m)
    return m
  }
  private async pop(colour: string, size: number, at: Vector3, ms = 220) { const m = this.card(colour, size, at); await this.clock.tween(ms, (t) => { m.material.opacity = (1 - t) ** 1.5; m.scale.setScalar(0.6 + t * 0.9) }, linear); m.removeFromParent(); m.geometry.dispose(); m.material.dispose() }
  private where(p: ShipAim) { return this.ship.localToWorld(new Vector3(...AT[p])) }
  private css(v: Vector3) { const q = v.clone().project(this.stage.camera); return { x: ((q.x + 1) / 2) * this.canvas.clientWidth, y: ((1 - q.y) / 2) * this.canvas.clientHeight } }
  /** Where a part is on the glass. */
  point(p: ShipAim) { return this.css(this.where(p)) }
  /** Where a hit on that side of yours would show. */
  side(f: Flank | null) { return this.css(this.mine.localToWorld(new Vector3(f ? ACROSS[f] : 0, -1.1, 0))) }

  // --- What happens

  sync(s: Ship) {
    for (const p of SHIP_PARTS) { const gone = s.hp[p] <= 0; this.parts[p].whole.visible = !gone; this.parts[p].wreck.visible = gone }
    this.fleet(s.fighters); this.push = 1
    this.look(VIEWS[Math.min(2, s.reach)]!)
  }
  private fleet(n: number) {
    this.flights = n
    while (this.wings.length > n * 3) { const w = this.wings.pop()!; w.g.traverse((o) => { if ((o as Mesh).isMesh) (o as Mesh).geometry.dispose() }); w.g.removeFromParent() }
    while (this.wings.length < n * 3) {
      const g = new Group(), { box, dark } = this.shop, red = this.shop.rust, i = this.wings.length
      box(0.7, 0.16, 0.2, red, 0, 0, 0, g); box(0.24, 0.06, 0.9, dark, 0.05, 0, 0, g); const jet = this.card('#ff9a4a', 0.6, new Vector3(0.45, 0, 0)); jet.quaternion.identity(); jet.material.depthTest = true; g.add(jet)
      this.wings.push({ g, a: i * 0.42 + Math.floor(i / 3) * 2.4 }); this.shop.root.add(g)
    }
  }
  /** The first look: from along her side, round to where you'll fight her from. */
  async reveal(s: Ship) {
    const to = VIEWS[s.reach]!, from: View = { elevation: 14, azimuth: -52, distance: 30, target: [-3, 0.6, 0] }
    this.look(from); await this.clock.tween(700, () => {}, linear)
    await this.clock.tween(1900, (t) => this.look(between(from, to, t)), smooth); this.look(to)
  }
  async reach(to: number, ran: boolean) {
    const from = this.view, v = VIEWS[to]!
    if (ran) this.push = 2.6
    await this.clock.tween(ran ? 900 : 800, (t) => { this.look(between(from, v, t)); if (ran) { this.push = 2.6 - t * 1.6; this.ship.position.x = Math.sin(t * Math.PI) * 1.8 } }, smooth)
    this.ship.position.x = 0; this.look(v)
  }
  private async bolt(from: Vector3, to: Vector3, colour: string, wide: number, ms: number) {
    const m = new Mesh(new BoxGeometry(wide, wide, 1), new MeshBasicMaterial({ color: new Color(colour).multiplyScalar(2.2), transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }))
    this.shop.root.add(m)
    await this.clock.tween(ms, (t) => { const a = from.clone().lerp(to, t), b = from.clone().lerp(to, Math.max(0, t - 0.45)); m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(to); m.scale.z = Math.max(0.1, a.distanceTo(b)) }, linear)
    m.removeFromParent(); m.geometry.dispose(); m.material.dispose()
  }
  /** Yours: both guns, and where it lands. */
  async shot(p: ShipAim, broke: boolean) {
    const to = this.where(p)
    for (const g of this.guns) { g.position.z = -0.1; void this.clock.tween(260, (t) => { g.position.z = -0.1 - t * 0.3 }, out) }
    this.shake(0.2)
    await Promise.all(this.guns.map((g) => this.bolt(this.mine.localToWorld(g.position.clone().add(new Vector3(0, 0.3, -0.9))), to, '#9ff0ff', 0.16, 190)))
    void this.pop('#dff8ff', 4, to); this.shake(0.4); this.clock.freeze(50)
    for (let i = 0; i < 12; i += 1) this.bit(to, '#ffc36a', 1 + (i % 3) * 0.4, new Vector3(Math.cos(i * 2.4) * 3.4, Math.sin(i * 1.7) * 2.6, 1.5), 0.5 + (i % 4) * 0.08)
    if (!broke) return
    this.clock.freeze(110); this.shake(0.9)
    if (p !== 'keel') { this.parts[p].whole.visible = false; this.parts[p].wreck.visible = true }
    void this.pop('#ffb14d', 9, to, 420)
    for (let i = 0; i < 34; i += 1) this.bit(to, i % 3 ? '#ffb14d' : '#fff0c2', 1.4 + (i % 5) * 0.4, new Vector3(Math.cos(i * 2.399) * (2 + (i % 4)), Math.sin(i * 1.3) * 3.4, Math.sin(i * 2.1) * 2), 0.9 + (i % 6) * 0.12)
    await this.clock.wait(420)
  }
  /** Theirs: from the part that's firing, or from the fighters, to a side of yours. */
  async hit(from: 'guns' | 'tail' | 'fighters', side: Flank | null, through: boolean) {
    const to = this.mine.localToWorld(new Vector3(side ? ACROSS[side] : 0, -1.35, -0.8)), at = from === 'fighters' ? this.wings.map((w) => w.g.position.clone()) : [this.where(from)]
    if (from !== 'fighters') { void this.pop('#ff8a5a', 3.4, at[0]!); await this.clock.wait(90) }
    await Promise.all(at.map((a, i) => this.clock.wait(i * 70).then(() => this.bolt(a, to, '#ff7a55', from === 'guns' ? 0.24 : 0.12, 230))))
    if (!through) { void this.pop('#59d9f0', 2.8, to, 380); this.shake(0.25); return }
    void this.pop('#ff9a5a', 2.6, to, 420); this.shake(0.85); this.clock.freeze(70)
    for (let i = 0; i < 14; i += 1) this.bit(to, '#ffb14d', 0.32, new Vector3(Math.cos(i * 2.4) * 1.6, 0.6 + (i % 4) * 0.4, 0.4), 0.5)
  }
  async launches() {
    const from = this.where('hangar'); void this.pop('#ff9a4a', 4, from, 400)
    this.fleet(this.flights + 1)
    const fresh = this.wings.slice(-3)
    for (const w of fresh) w.g.scale.setScalar(0.01)
    await this.clock.tween(620, (t) => { for (const w of fresh) w.g.scale.setScalar(0.2 + t * 0.8) }, out)
  }
  async flak() {
    const at = this.wings.map((w) => w.g.position.clone())
    for (const [i, a] of at.entries()) { void this.pop('#ffe2a0', 2.6, a, 300); for (let k = 0; k < 6; k += 1) this.bit(a, '#ffc36a', 0.9, new Vector3(Math.cos(k * 1.05 + i) * 2.4, Math.sin(k * 1.05) * 2.4, 0), 0.5); this.shake(0.3); await this.clock.wait(80) }
    this.fleet(0); await this.clock.wait(160)
  }
  /** You go under her, and the port comes up. */
  async lands() { const from = this.view, to: View = { elevation: -14, azimuth: -3, distance: 22, target: [0.4, -2.6, 0] }; await this.clock.tween(1100, (t) => this.look(between(from, to, t)), smooth) }
  async sinks() { this.shake(1); await this.clock.wait(260); this.shake(1); await this.clock.wait(500) }
  dispose() {
    cancelAnimationFrame(this.raf); this.raf = 0
    this.clock.clear(); this.fleet(0)
    for (const s of this.sparks) (s.mesh.material as MeshBasicMaterial).dispose()
    for (const f of this.flames) { f.geometry.dispose(); f.material.dispose() }
    this.dot.dispose(); this.flare.dispose()
    this.stage.dispose()
  }
}
