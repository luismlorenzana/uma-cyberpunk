// Everyone on the board: a pixel figure that turns to the camera, the ring at her feet with her Charge on it, and the
// machine, which is big enough to be built rather than drawn.
import { AdditiveBlending, BoxGeometry, CanvasTexture, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshDepthMaterial, MeshStandardMaterial, NearestFilter, PlaneGeometry, PointLight, RGBADepthPacking, SRGBColorSpace, Vector3, type Camera } from 'three'
import { rimmed, silhouetteNormals } from './relief'
import { CHARGE_MAX, setupOf, type Dir, type Mission, type Part, type Side, type Unit } from '@cyber/rules/battle'
import { glow } from './paint'
import { merge } from './builder'
import type { Clock } from './clock'
import { CELL, figureCanvas, type Cloth, type Pose } from './pixels'

/** A figure's height on the board, for 64 pixels of cell. A tile is 1. */
const TALL = 1.62
export const SIDE_COLOUR = { crew: '#59d9f0', foe: '#ff6a55' } as const
const BARE = { left: null, right: null } as const
const TURN: Record<Dir, number> = { S: 0, E: Math.PI / 2, N: Math.PI, W: -Math.PI / 2 }

interface Skin { map: CanvasTexture; normal: CanvasTexture }

/** What else a ring says about her, each in a shape of its own. */
export interface Told { pinned?: boolean; marked?: boolean; /** Somebody's picked her for a duel. */ picked?: boolean; bared?: boolean; watching?: boolean }

/** The ring: whose side she's on, which way she looks, and up to three lights of Charge. */
class Ring {
  readonly mesh: Mesh<PlaneGeometry, MeshBasicMaterial>
  private readonly canvas = document.createElement('canvas')
  private readonly map: CanvasTexture
  private drawn = ''
  constructor(public colour: string) {
    this.canvas.width = this.canvas.height = 64
    this.map = new CanvasTexture(this.canvas)
    this.map.colorSpace = SRGBColorSpace; this.map.magFilter = NearestFilter
    this.mesh = new Mesh(new PlaneGeometry(1.12, 1.12), new MeshBasicMaterial({ map: this.map, transparent: true, depthWrite: false, toneMapped: false }))
    this.mesh.rotation.x = -Math.PI / 2
    this.mesh.position.y = 0.022
  }
  draw(face: Dir, charge: number, active: boolean, { pinned, marked, picked, bared, watching }: Told = {}) {
    const key = `${face}${charge}${active}${pinned}${marked}${picked}${bared}${watching}${this.colour}`
    if (key === this.drawn) return
    this.drawn = key
    const g = this.canvas.getContext('2d')!
    g.clearRect(0, 0, 64, 64)
    g.strokeStyle = 'rgba(5,10,18,.75)'; g.lineWidth = 6; g.beginPath(); g.arc(32, 32, 22, 0, 7); g.stroke()
    g.strokeStyle = this.colour; g.lineWidth = active ? 3.5 : 2; g.globalAlpha = active ? 1 : 0.8; g.beginPath(); g.arc(32, 32, 22, 0, 7); g.stroke()
    g.globalAlpha = 1
    // The notch: the way she's looking.
    g.save(); g.translate(32, 32); g.rotate(-TURN[face]); g.fillStyle = 'rgba(5,10,18,.9)'; g.beginPath(); g.moveTo(-10, 19); g.lineTo(10, 19); g.lineTo(0, 32); g.fill()
    g.fillStyle = this.colour; g.beginPath(); g.moveTo(-7, 20.5); g.lineTo(7, 20.5); g.lineTo(0, 30); g.fill(); g.restore()
    // Her Charge, always on the camera's side so it's never behind her.
    for (let i = 0; i < CHARGE_MAX; i += 1) {
      const a = Math.PI / 2 + (1 - i) * 0.52, x = 32 + Math.cos(a) * 22, y = 32 + Math.sin(a) * 22, on = i < charge
      g.fillStyle = 'rgba(5,10,18,.95)'; g.beginPath(); g.arc(x, y, 5.4, 0, 7); g.fill()
      g.fillStyle = on ? '#ffd666' : '#33404f'; g.beginPath(); g.arc(x, y, on ? 4 : 2.6, 0, 7); g.fill()
      if (on) { g.fillStyle = '#fffbe6'; g.beginPath(); g.arc(x - 0.8, y - 0.8, 1.6, 0, 7); g.fill() }
    }
    // Marked: a sight drawn round her.
    if (marked) { g.strokeStyle = '#c79bff'; g.lineWidth = 3; g.beginPath(); g.arc(32, 32, 29, 0, 7); g.stroke(); for (let i = 0; i < 4; i += 1) { g.save(); g.translate(32, 32); g.rotate((i * Math.PI) / 2); g.fillStyle = '#e6d2ff'; g.fillRect(24, -1.5, 8, 3); g.restore() } }
    // Picked for a duel: two blades crossed at the back of the ring.
    if (picked) for (const a of [-0.6, 0.6]) { g.save(); g.translate(32, 11); g.rotate(a); g.fillStyle = '#0b1018'; g.fillRect(-3, -10, 6, 20); g.fillStyle = '#ffd666'; g.fillRect(-1.5, -9, 3, 14); g.fillStyle = '#ff8a6a'; g.fillRect(-3, 4, 6, 2); g.restore() }
    // Bared: the ring's broken, so nothing's in the way.
    if (bared) { g.strokeStyle = '#ff9b3d'; g.lineWidth = 3; g.setLineDash([5, 7]); g.beginPath(); g.arc(32, 32, 27, 0, 7); g.stroke(); g.setLineDash([]) }
    // On watch: an open eye at the front, the way she's looking.
    if (watching) { g.save(); g.translate(32, 32); g.rotate(-TURN[face]); g.fillStyle = '#0b1018'; g.beginPath(); g.ellipse(0, 13, 9, 5.5, 0, 0, 7); g.fill(); g.fillStyle = '#eafaff'; g.beginPath(); g.ellipse(0, 13, 7, 3.6, 0, 0, 7); g.fill(); g.fillStyle = '#0b1018'; g.beginPath(); g.arc(0, 13, 2.4, 0, 7); g.fill(); g.restore() }
    // Pinned: four clamps across the ring, until her next turn's gone by.
    if (pinned) for (let i = 0; i < 4; i += 1) { g.save(); g.translate(32, 32); g.rotate(Math.PI / 4 + (i * Math.PI) / 2); g.fillStyle = '#0b1018'; g.fillRect(14, -5, 16, 10); g.fillStyle = '#ff9b3d'; g.fillRect(15.5, -3.5, 13, 7); g.fillStyle = '#fff0c2'; g.fillRect(15.5, -3.5, 13, 2); g.restore() }
    this.map.needsUpdate = true
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.map.dispose() }
}

export interface Person {
  /** Less movement: she doesn't breathe, and nothing on her pulses. */
  still?: boolean
  readonly id: string
  readonly group: Group
  face: Dir
  charge: number
  active: boolean
  pose: Pose
  readonly broken: Set<Part>
  kneels: boolean
  /** What her ring says besides. */
  told: Told
  refresh(): void
  step(camera: Camera, dt: number): void
  /** Where a part is, from the group's middle, for numbers and sparks. */
  part(part: Part, camera: Camera): Vector3
  tint(amount: number): void
  fade(opacity: number): void
  dispose(): void
}

/** Her picture in a figure's frame: the whole of her, fitted with her feet on its floor, never cropped. */
function pictured(img: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement('canvas'), scale = 4
  c.width = CELL.width * scale; c.height = CELL.height * scale
  const g = c.getContext('2d')!, floor = (CELL.height - CELL.foot) * scale, k = Math.min(c.width / img.width, floor / img.height)
  g.drawImage(img, (c.width - img.width * k) / 2, floor - img.height * k, img.width * k, img.height * k)
  return c
}
export class Rig implements Person {
  still = false
  readonly group = new Group()
  readonly body: Mesh<PlaneGeometry, MeshStandardMaterial>
  private readonly ring: Ring
  private readonly shadow: Mesh<PlaneGeometry, MeshBasicMaterial>
  private readonly depth: MeshDepthMaterial
  private readonly skins = new Map<string, Skin>()
  private clock: number
  private shown = ''
  readonly broken = new Set<Part>()
  readonly id: string
  charge: number
  face: Dir
  active = false
  pose: Pose = 'stand'
  kneels = false
  told: Told = {}
  private collar = false
  /** She carries what the mission gave her, until a Collar opens and she puts it down. */
  private armed = true
  private readonly lock: Mesh<PlaneGeometry, MeshBasicMaterial> | null = null
  /** 0 to 1: how close her big attack is. It glows at the arm that'll fire it. */
  heatTo = 0
  private readonly ember: Mesh<PlaneGeometry, MeshBasicMaterial> | null = null
  /** Cut loose: her visor's dark, and she's put down what she was carrying. */
  private loose = false
  /** Her own picture, once it's loaded: a named foe's, by her slot (docs/foes.md). Until then, and kneeling, her drawn figure. */
  private photo: HTMLImageElement | null = null
  constructor(private readonly mission: Mission, unit: Unit, private readonly cloth: Cloth, ghost = false, picture?: string) {
    if (picture && typeof Image !== 'undefined') { const img = new Image(); img.crossOrigin = 'anonymous'; img.onload = () => { this.photo = img; this.skins.clear(); this.refresh() }; img.src = picture }
    this.id = unit.id; this.face = unit.face; this.charge = unit.charge; this.kneels = unit.kneels
    this.clock = (unit.x * 370 + unit.z * 190) % 900
    this.ring = new Ring(SIDE_COLOUR[setupOf(mission, unit.id).side])
    const width = (TALL * CELL.width) / CELL.height, plane = new PlaneGeometry(width, TALL)
    plane.translate(0, TALL / 2 - TALL * (1 - CELL.foot / CELL.height), 0)
    const mat = new MeshStandardMaterial({ alphaTest: ghost ? 0.05 : 0.5, roughness: 0.8, side: DoubleSide, emissive: '#ffffff', emissiveIntensity: 0.3, transparent: ghost, opacity: ghost ? 0.62 : 1, depthWrite: !ghost })
    rimmed(mat)
    this.body = new Mesh(plane, mat)
    this.depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, alphaTest: 0.5, side: DoubleSide })
    this.body.customDepthMaterial = this.depth
    this.body.userData['lookAlphaDepth'] = !ghost
    this.body.castShadow = !ghost
    this.shadow = new Mesh(new PlaneGeometry(0.95, 0.6), new MeshBasicMaterial({ map: glow('#000000'), transparent: true, opacity: 0.6, depthWrite: false }))
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.position.y = 0.012
    this.group.add(this.ring.mesh, this.shadow, this.body)
    if (!ghost && mission.counts.some((c) => c.unit === unit.id)) {
      this.ember = new Mesh(new PlaneGeometry(1.5, 1.5), new MeshBasicMaterial({ map: glow('#ffae3d'), transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0 }))
      this.group.add(this.ember)
    }
    if (setupOf(mission, unit.id).collar) {
      // The Collar's one light, at her throat and at the back where it opens.
      this.lock = new Mesh(new PlaneGeometry(0.85, 0.85), new MeshBasicMaterial({ map: glow('#ff3b30'), transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }))
      this.group.add(this.lock)
      this.belongs('foe', unit.held)
    }
    this.refresh()
  }
  belongs(side: Side, held: boolean) {
    this.ring.colour = SIDE_COLOUR[side]
    this.collar = held; this.armed = held || !setupOf(this.mission, this.id).collar
    if (this.lock) this.lock.visible = held
  }
  /** Nothing's telling her what to do any more. */
  goes(free: boolean) { this.loose = free }
  /** It strains, it goes white, and then it isn't there. */
  async unlock(clock: Clock) {
    if (!this.lock) return
    const m = this.lock
    await clock.tween(520, (t) => { m.scale.setScalar(1 + t * 0.9 + Math.sin(t * 60) * 0.12); m.material.color.setRGB(1, 1 + t * 2, 1 + t * 2) }, (t) => t * t)
    m.visible = false; m.scale.setScalar(1); m.material.color.set('#ffffff')
  }
  private key(pose: Pose) { return `${this.face}|${pose}|${this.collar}${this.armed}${this.loose}|${[...this.broken].sort().join()}` }
  private skin(pose: Pose): Skin {
    const key = this.key(pose)
    let s = this.skins.get(key)
    if (!s) {
      const canvas = this.photo && pose !== 'kneel' ? pictured(this.photo) : figureCanvas({ cloth: this.loose ? { ...this.cloth, glow: '#2b3644' } : this.cloth, arms: this.armed && !this.loose ? setupOf(this.mission, this.id).arms : BARE, collar: this.collar, broken: this.broken as ReadonlySet<'left' | 'right' | 'legs'>, face: this.face, pose })
      const tex = (c: HTMLCanvasElement, colour: boolean) => { const t = new CanvasTexture(c); t.magFilter = t.minFilter = NearestFilter; t.generateMipmaps = false; if (colour) t.colorSpace = SRGBColorSpace; return t }
      s = { map: tex(canvas, true), normal: tex(silhouetteNormals(canvas, 3), false) }
      this.skins.set(key, s)
    }
    return s
  }
  refresh() {
    const pose = this.kneels ? 'kneel' : this.pose === 'stand' && !this.still && this.clock % 1500 > 900 ? 'breathe' : this.pose
    const key = this.key(pose)
    if (key !== this.shown) {
      this.shown = key
      const s = this.skin(pose), m = this.body.material
      m.map = m.emissiveMap = s.map; m.normalMap = s.normal; m.needsUpdate = true
      this.depth.map = s.map; this.depth.needsUpdate = true
    }
    this.ring.draw(this.face, this.charge, this.active, this.told)
    this.ring.mesh.visible = !this.kneels
  }
  step(camera: Camera, dt: number) {
    this.clock += dt * 1000
    const dx = camera.position.x - this.group.position.x, dz = camera.position.z - this.group.position.z
    this.body.rotation.y = Math.atan2(dx, dz)
    // Stretched by the camera's pitch, so the painted proportions hold (uma-stage's `stepFigure`).
    this.body.scale.y = 1 / Math.max(0.55, Math.cos(Math.atan2(camera.position.y - this.group.position.y - 0.8, Math.hypot(dx, dz))))
    const beat = this.active && !this.kneels && !this.still ? 1 + Math.sin(this.clock / 210) * 0.035 : 1
    this.ring.mesh.scale.setScalar(beat)
    if (this.ember) {
      const arm = this.mission.counts.find((c) => c.unit === this.id)!.part, hum = 0.7 + Math.sin(this.clock / (150 - this.heatTo * 90)) * 0.3
      this.ember.position.copy(this.part(arm, camera)).add(new Vector3(0, 0, 0.14)); this.ember.position.y *= this.body.scale.y
      this.ember.quaternion.copy(camera.quaternion); this.ember.material.opacity = this.broken.has(arm) ? 0 : this.heatTo * hum
    }
    if (this.lock?.visible) {
      const back = this.face === 'N' ? 0.02 : 0.12
      this.lock.position.set(Math.sin(this.body.rotation.y) * back, 0.98 * this.body.scale.y, Math.cos(this.body.rotation.y) * back)
      this.lock.quaternion.copy(camera.quaternion)
      this.lock.material.opacity = 0.62 + Math.sin(this.clock / 190) * 0.3
    }
    this.refresh()
  }
  part(part: Part, camera: Camera) {
    // Her right hand is on the viewer's left when she looks at the camera.
    const hand = part === 'right' ? -1 : part === 'left' ? 1 : 0, look = this.face === 'N' ? -1 : 1
    const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0)
    const across = this.face === 'E' || this.face === 'W' ? 0.1 * hand : 0.3 * hand * look
    return new Vector3(0, part === 'legs' ? 0.32 : part === 'core' ? 0.86 : 0.84, 0).addScaledVector(right, across)
  }
  tint(amount: number) { this.body.material.emissiveIntensity = 0.3 + amount * 2.6 }
  fade(opacity: number) { this.group.visible = opacity > 0.02; this.body.material.transparent = opacity < 1; this.body.material.opacity = opacity; this.shadow.material.opacity = 0.6 * opacity }
  dispose() {
    this.group.removeFromParent()
    for (const s of this.skins.values()) { s.map.dispose(); s.normal.dispose() }
    this.body.geometry.dispose(); this.body.material.dispose(); this.depth.dispose()
    this.shadow.geometry.dispose(); this.shadow.material.map?.dispose(); this.shadow.material.dispose(); this.ring.dispose()
    if (this.ember) { this.ember.geometry.dispose(); this.ember.material.map?.dispose(); this.ember.material.dispose() }
    if (this.lock) { this.lock.geometry.dispose(); this.lock.material.map?.dispose(); this.lock.material.dispose() }
  }
}

/** The hauler's gate: a slab of a ramp with people behind it. It cracks as it takes harm, and swings shut when they're away. */
export class Gate implements Person {
  still = false
  readonly group = new Group()
  private readonly slab = new Group()
  private readonly mat = new MeshStandardMaterial({ color: '#b9c7d3', roughness: 0.5, metalness: 0.4, emissive: '#ff5a3d', emissiveIntensity: 0 })
  private readonly bars = new MeshStandardMaterial({ color: '#c98f2b', roughness: 0.6, metalness: 0.3 })
  private readonly cracks: Mesh[] = []
  readonly broken = new Set<Part>()
  readonly id: string
  face: Dir
  charge = 0
  active = false
  pose: Pose = 'stand'
  told: Told = {}
  private down = false
  private flash = 0
  constructor(unit: Unit) {
    this.id = unit.id; this.face = unit.face
    const box = (w: number, h: number, d: number, m: MeshStandardMaterial, x: number, y: number, z: number) => { const b = new Mesh(new BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; this.slab.add(b); return b }
    box(0.14, 0.62, 1.7, this.mat, 0, 0.31, 0); for (const z of [-0.6, 0, 0.6]) box(0.18, 0.66, 0.1, this.bars, 0.01, 0.33, z)
    for (const [y, z, r] of [[0.4, -0.3, 0.6], [0.25, 0.35, -0.5], [0.45, 0.2, 1.1], [0.2, -0.55, -0.9]] as const) { const c = box(0.17, 0.4, 0.04, CRACK, 0.01, y, z); c.rotation.x = r; c.visible = false; this.cracks.push(c) }
    this.group.add(this.slab)
  }
  get kneels() { return this.down }
  set kneels(v: boolean) { this.down = v; this.slab.rotation.z = v ? -1.2 : 0 }
  /** 0 to 1: how much of it is left. */
  health(share: number) { this.cracks.forEach((c, i) => { c.visible = share < 1 - (i + 0.5) / this.cracks.length }) }
  close(t: number) { this.slab.scale.y = 1 + t * 1.3 }
  refresh() {}
  step(_: Camera, dt: number) { this.flash = Math.max(0, this.flash - dt * 5); this.mat.emissiveIntensity = this.flash * 1.5 }
  part() { return new Vector3(0.1, 0.4, 0) }
  tint(amount: number) { this.flash = Math.max(this.flash, amount) }
  fade(opacity: number) { this.group.visible = opacity > 0.02 }
  dispose() { this.group.removeFromParent(); this.group.traverse((o) => { if ((o as Mesh).isMesh) (o as Mesh).geometry.dispose() }); this.mat.dispose(); this.bars.dispose() }
}
const CRACK = new MeshStandardMaterial({ color: '#1a1210', roughness: 1 })

/** A gun on a post. It turns to look, and never goes anywhere. */
export class Turret implements Person {
  still = false
  readonly group = new Group()
  private readonly head = new Group()
  private readonly ring = new Ring(SIDE_COLOUR.foe)
  private readonly body = new MeshStandardMaterial({ color: '#8d3b30', roughness: 0.55, metalness: 0.4, emissive: '#ff5a3d', emissiveIntensity: 0 })
  private readonly steel = new MeshStandardMaterial({ color: '#4b5c71', roughness: 0.5, metalness: 0.5 })
  private readonly eye = new MeshBasicMaterial({ color: '#ff4a3a', toneMapped: false })
  private readonly barrel = new Group()
  readonly broken = new Set<Part>()
  readonly id: string
  face: Dir
  charge = 0
  active = false
  pose: Pose = 'stand'
  kneels = false
  told: Told = {}
  private flash = 0
  constructor(unit: Unit) {
    this.id = unit.id; this.face = unit.face
    const box = (w: number, h: number, d: number, m: MeshStandardMaterial | MeshBasicMaterial, x: number, y: number, z: number, to: Group) => { const b = new Mesh(new BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; to.add(b) }
    box(0.62, 0.14, 0.62, this.steel, 0, 0.07, 0, this.group); box(0.2, 0.62, 0.2, this.steel, 0, 0.42, 0, this.group)
    // The head looks along +z, and the group's own turn is hers.
    box(0.56, 0.36, 0.5, this.body, 0, 0, 0, this.head); box(0.3, 0.07, 0.04, this.eye, 0, 0.06, 0.26, this.head); box(0.62, 0.08, 0.56, this.steel, 0, 0.2, 0, this.head)
    box(0.12, 0.12, 0.8, this.steel, 0.16, -0.06, 0.55, this.barrel); this.head.add(this.barrel)
    this.head.position.y = 0.86; this.group.add(this.head, this.ring.mesh)
  }
  refresh() { this.ring.draw(this.face, this.charge, this.active, this.told); this.head.rotation.y = TURN[this.face]; this.barrel.visible = !this.broken.has('right') }
  step(_: Camera, dt: number) { this.flash = Math.max(0, this.flash - dt * 5); this.body.emissiveIntensity = this.flash * 1.5; this.refresh() }
  part(part: Part) { return new Vector3(0, part === 'legs' ? 0.35 : 0.86, 0.1) }
  tint(amount: number) { this.flash = Math.max(this.flash, amount) }
  fade(opacity: number) { this.group.visible = opacity > 0.02 }
  dispose() { this.group.removeFromParent(); this.ring.dispose(); this.group.traverse((o) => { if ((o as Mesh).isMesh) (o as Mesh).geometry.dispose() }); this.body.dispose(); this.steel.dispose(); this.eye.dispose() }
}

/** The cannon on legs. Looks along −x here, and the group turns it. Its gun arm carries the barrel, two tiles long. */
export class Machine implements Person {
  still = false
  readonly group = new Group()
  private readonly shell = new Group()
  readonly barrel = new Group()
  private readonly heat: MeshStandardMaterial
  private readonly eye: MeshBasicMaterial
  private readonly halo: MeshBasicMaterial
  private readonly lamp = new PointLight('#ffae3d', 0, 5, 1.6)
  private readonly mats: (MeshStandardMaterial | MeshBasicMaterial)[] = []
  readonly broken = new Set<Part>()
  readonly id: string
  face: Dir
  charge = 0
  active = false
  pose: Pose = 'stand'
  kneels = false
  told: Told = {}
  /** 0 to 1: how close the big attack is. */
  heatTo = 0.25
  private t = 0
  private flash = 0
  constructor(unit: Unit) {
    this.id = unit.id; this.face = unit.face
    const mat = (color: string, more: ConstructorParameters<typeof MeshStandardMaterial>[0] = {}) => { const m = new MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.45, emissive: '#ff5a3d', emissiveIntensity: 0, ...more }); this.mats.push(m); return m }
    const red = mat('#8d3b30'), dark = mat('#28323f'), steel = mat('#8497ab'), plate = mat('#a9b9c9')
    this.heat = mat('#6b4a1c', { emissive: '#ff9a2e', emissiveIntensity: 0.4 })
    const box = (w: number, h: number, d: number, m: MeshStandardMaterial | MeshBasicMaterial, x: number, y: number, z: number, to = this.shell) => { const b = new Mesh(new BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; to.add(b); return b }
    box(0.66, 0.5, 0.6, red, 0.06, 0.92, 0); box(0.5, 0.12, 0.46, dark, 0.06, 1.21, 0); box(0.2, 0.2, 0.62, dark, 0.38, 0.86, 0)
    for (const y of [0.78, 0.92, 1.06]) box(0.02, 0.05, 0.4, dark, 0.395, y, 0)
    // The plate covers its front and the near side, which is why neither is worth shooting.
    box(0.09, 0.78, 0.74, plate, -0.42, 0.84, 0.04); box(0.6, 0.7, 0.08, plate, -0.02, 0.82, 0.37); box(0.1, 0.1, 0.78, steel, -0.44, 1.2, 0.04)
    for (const [x, z, r] of [[-0.3, 0.28, 0.4], [0.36, 0.28, -0.4], [-0.3, -0.3, 0.4], [0.36, -0.3, -0.4]] as const) { const leg = box(0.12, 0.76, 0.12, steel, x * 1.2, 0.36, z * 1.25); leg.rotation.z = r * 0.7; leg.rotation.x = z > 0 ? -0.24 : 0.24; box(0.24, 0.08, 0.24, dark, x * 1.68, 0.04, z * 1.55) }
    this.eye = new MeshBasicMaterial({ color: '#ff4a3a', toneMapped: false }); this.mats.push(this.eye)
    box(0.26, 0.07, 0.03, this.eye, 0.02, 1.0, 0.42)
    // The gun arm.
    const long = 2.05, tube = new Mesh(new CylinderGeometry(0.13, 0.16, long, 10), this.heat)
    tube.rotation.z = Math.PI / 2; tube.position.set(-long / 2 - 0.1, 0, 0); tube.castShadow = true; this.barrel.add(tube)
    box(0.5, 0.36, 0.34, dark, 0, 0, 0, this.barrel); box(0.16, 0.36, 0.36, steel, -long - 0.02, 0, 0, this.barrel)
    for (const x of [-0.7, -1.2, -1.7]) { const ring = new Mesh(new CylinderGeometry(0.18, 0.18, 0.06, 10), steel); ring.rotation.z = Math.PI / 2; ring.position.x = x; this.barrel.add(ring) }
    this.halo = new MeshBasicMaterial({ map: glow('#ffae3d'), transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.3 })
    const h = new Mesh(new PlaneGeometry(1.3, 1.3), this.halo); h.position.set(-long - 0.12, 0, 0.12); h.name = 'halo'; this.barrel.add(h)
    this.lamp.position.set(-long, 0.2, 0.3); this.barrel.add(this.lamp)
    this.barrel.position.set(-0.08, 1.02, -0.34)
    merge(this.shell)
    this.shell.add(this.barrel)
    this.group.add(this.shell)
  }
  refresh() {}
  step(camera: Camera, dt: number) {
    if (!this.still) this.t += dt
    this.flash = Math.max(0, this.flash - dt * 5)
    const gone = this.broken.has('right'), hum = 0.75 + Math.sin(this.t * (4 + this.heatTo * 14)) * 0.25
    this.heat.emissiveIntensity = gone ? 0 : 0.25 + this.heatTo * 2.4 * hum + this.flash * 3
    this.halo.opacity = gone ? 0 : 0.15 + this.heatTo * 0.75 * hum
    this.lamp.intensity = gone ? 0 : this.heatTo * 14 * hum
    this.shell.position.y = Math.sin(this.t * 1.7) * 0.012
    for (const m of this.mats) if (m instanceof MeshStandardMaterial && m !== this.heat) m.emissiveIntensity = this.flash * 1.4
    this.eye.color.set(this.kneels ? '#2a1512' : '#ff4a3a')
    this.barrel.getObjectByName('halo')?.quaternion.copy(camera.quaternion)
  }
  part(part: Part, _camera: Camera) { return part === 'right' ? new Vector3(-0.9, 1.05, -0.34) : part === 'legs' ? new Vector3(0, 0.3, 0.2) : part === 'left' ? new Vector3(-0.3, 0.85, 0.4) : new Vector3(0, 0.95, 0.1) }
  tint(amount: number) { this.flash = Math.max(this.flash, amount) }
  fade(opacity: number) { for (const m of this.mats) { m.transparent = opacity < 1; m.opacity = opacity; m.depthWrite = opacity > 0.9 } }
  dispose() { this.group.removeFromParent(); this.group.traverse((o) => { if ((o as Mesh).isMesh) (o as Mesh).geometry.dispose() }); this.mats.forEach((m) => m.dispose()); this.halo.map?.dispose(); this.halo.dispose() }
}
