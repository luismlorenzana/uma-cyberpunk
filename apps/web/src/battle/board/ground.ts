// What lies on the ground (docs/rpg/definition.md §4, "Ground that changes"): oil, fire, water, smoke and ice, the current that runs
// through the wet, and the metal floor and cut cables that carry it. Each has its own shape as well as its own colour, and a turn that
// would change any of it is drawn faintly first.
import { AdditiveBlending, BoxGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, NearestFilter, PlaneGeometry, RepeatWrapping, SRGBColorSpace, type Camera } from 'three'
import { liveTiles, type GroundKind, type Mission, type State, type Tile } from '@cyber/rules/battle'
import { spot } from './builder'
import { arcs, painted, stream } from './paint'

type Look = { map: CanvasTexture; opacity: number; glows?: true }
const flat = (draw: (r: (x: number, y: number, w: number, h: number, c: string) => void, roll: () => number, g: CanvasRenderingContext2D) => void, seed: number): CanvasTexture => painted(32, 32, (r, g) => draw(r, stream(seed), g)) as CanvasTexture
const LOOKS: Readonly<Record<GroundKind | 'grating', () => Look>> = {
  // A black slick with an amber rim and a sheen on it.
  oil: () => ({ opacity: 0.95, map: flat((_, roll, g) => { for (const [x, y, w, h] of [[15, 16, 13, 11], [8, 11, 6, 5], [24, 22, 5, 5]] as const) { g.fillStyle = 'rgba(214,150,60,.95)'; g.beginPath(); g.ellipse(x, y, w + 1.6, h + 1.6, 0, 0, 7); g.fill() } for (const [x, y, w, h] of [[15, 16, 13, 11], [8, 11, 6, 5], [24, 22, 5, 5]] as const) { g.fillStyle = 'rgba(12,10,18,1)'; g.beginPath(); g.ellipse(x, y, w, h, 0, 0, 7); g.fill() } for (let i = 0; i < 7; i += 1) { g.fillStyle = ['rgba(120,90,200,.5)', 'rgba(70,160,170,.45)', 'rgba(200,120,90,.35)'][i % 3]!; g.fillRect(6 + Math.floor(roll() * 18), 8 + Math.floor(roll() * 15), 4 + Math.floor(roll() * 5), 1) } }, 11) }),
  fire: () => ({ opacity: 0.95, glows: true, map: flat((r, roll) => { for (let i = 0; i < 46; i += 1) { const x = Math.floor(roll() * 30), y = Math.floor(roll() * 30); r(x, y, 2 + Math.floor(roll() * 3), 2, ['#ff8a2e', '#ffc23d', '#e2521c'][i % 3]!) } }, 12) }),
  // Ripples, level with the floor.
  water: () => ({ opacity: 0.78, map: flat((r, roll) => { r(0, 0, 32, 32, '#1d6f8c'); for (let i = 0; i < 11; i += 1) r(Math.floor(roll() * 24), Math.floor(roll() * 31), 5 + Math.floor(roll() * 6), 1, i % 2 ? '#5cc3dd' : '#2f8fae') }, 13) }),
  smoke: () => ({ opacity: 0.5, map: flat((_, roll, g) => { for (let i = 0; i < 9; i += 1) { g.fillStyle = 'rgba(190,200,212,.4)'; g.beginPath(); g.arc(5 + roll() * 22, 5 + roll() * 22, 5 + roll() * 4, 0, 7); g.fill() } }, 14) }),
  // Pale, with cracks.
  ice: () => ({ opacity: 0.8, map: flat((r, roll, g) => { r(0, 0, 32, 32, '#bfe8f7'); g.strokeStyle = '#ffffff'; g.lineWidth = 1; for (let i = 0; i < 6; i += 1) { g.beginPath(); g.moveTo(roll() * 32, roll() * 32); g.lineTo(roll() * 32, roll() * 32); g.stroke() } r(0, 31, 32, 1, '#7fb9d0'); r(31, 0, 1, 32, '#7fb9d0') }, 15) }),
  grating: () => ({ opacity: 1, map: flat((r) => { r(0, 0, 32, 32, '#1a222d'); for (let k = 0; k < 32; k += 4) { r(k, 0, 1, 32, '#7c8da0'); r(0, k, 32, 1, '#56657a') } }, 16) }),
}
/** Something that stands up off the floor, so it's seen past whoever's in front of it. */
const flame = () => painted(16, 24, (r) => { for (const [x, y, w, h, c] of [[5, 6, 6, 18, '#e2521c'], [3, 12, 10, 12, '#ff8a2e'], [6, 11, 4, 13, '#ffc23d'], [7, 2, 2, 6, '#e2521c'], [7, 17, 2, 7, '#fff0b0']] as const) r(x, y, w, h, c) })
const puff = () => painted(32, 24, (_, g) => { for (const [x, y, d] of [[9, 15, 8], [20, 14, 9], [14, 8, 7]] as const) { g.fillStyle = 'rgba(196,206,218,.55)'; g.beginPath(); g.arc(x, y, d, 0, 7); g.fill() } })

const TALL: Partial<Readonly<Record<GroundKind, { make: () => ReturnType<typeof flame>; w: number; h: number; opacity: number }>>> = { fire: { make: flame, w: 0.5, h: 0.75, opacity: 0.95 }, smoke: { make: puff, w: 1.25, h: 0.95, opacity: 0.55 } }

export class GroundView {
  readonly group = new Group()
  private readonly plane = new PlaneGeometry(0.98, 0.98)
  private readonly looks = new Map<string, MeshBasicMaterial>()
  private readonly lies = new Map<string, Mesh[]>()
  private readonly would: Mesh[] = []
  private readonly current: { map: CanvasTexture; mat: MeshBasicMaterial } | null
  private readonly wires: Mesh[] = []
  private shown = ''
  private t = 0
  /** `own` is what a place draws for itself, such as a lock that floods from wall to wall. */
  constructor(private readonly mission: Mission, private readonly own: ReadonlySet<GroundKind> = new Set()) {
    const map = arcs() as CanvasTexture
    map.wrapS = map.wrapT = RepeatWrapping; map.repeat.set(0.25, 0.35)
    this.current = { map, mat: new MeshBasicMaterial({ map, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }) }
    for (const t of mission.floor?.grating ?? []) this.group.add(this.tile(t, this.look('grating'), 0.006))
    for (const t of mission.floor?.cables ?? []) {
      const wire = new Mesh(new BoxGeometry(0.7, 0.05, 0.05), new MeshBasicMaterial({ color: '#c79bff', toneMapped: false }))
      wire.position.copy(spot(mission, t)); wire.position.y += 0.05; wire.rotation.y = 0.5
      this.wires.push(wire); this.group.add(wire)
    }
  }
  private look(kind: GroundKind | 'grating' | `tall-${GroundKind}`): MeshBasicMaterial {
    let mat = this.looks.get(kind)
    if (mat) return mat
    if (kind.startsWith('tall-')) { const t = TALL[kind.slice(5) as GroundKind]!; mat = new MeshBasicMaterial({ map: t.make(), transparent: true, opacity: t.opacity, depthWrite: false, toneMapped: false }) }
    else { const l = LOOKS[kind as GroundKind](); l.map.minFilter = NearestFilter; l.map.colorSpace = SRGBColorSpace; mat = new MeshBasicMaterial({ map: l.map, transparent: true, opacity: l.opacity, depthWrite: false, toneMapped: !l.glows }) }
    this.looks.set(kind, mat)
    return mat
  }
  private tile(at: Tile, mat: MeshBasicMaterial, up = 0.012): Mesh {
    const m = new Mesh(this.plane, mat)
    m.rotation.x = -Math.PI / 2; m.position.copy(spot(this.mission, at)); m.position.y += up; m.renderOrder = 1
    return m
  }
  private put(kind: GroundKind, at: Tile): Mesh[] {
    const tall = TALL[kind], all = [this.tile(at, this.look(kind))]
    if (tall) { const up = new Mesh(new PlaneGeometry(tall.w, tall.h), this.look(`tall-${kind}`)); up.position.copy(spot(this.mission, at)); up.position.y += tall.h / 2; up.position.z += 0.12; up.userData['tall'] = kind; up.userData['at'] = at[0] * 7 + at[1] * 3; up.renderOrder = 2; all.push(up) }
    return all
  }
  /** Straight to what lies there now, and what's live. */
  sync(s: State) {
    const live = liveTiles(s), key = JSON.stringify([Object.entries(s.ground).map(([k, p]) => `${k}${p.kind}`), [...live]])
    this.paint(null)
    if (key === this.shown) return
    this.shown = key
    for (const all of this.lies.values()) for (const m of all) this.drop(m)
    this.lies.clear()
    for (const [k, p] of Object.entries(s.ground)) if (!this.own.has(p.kind)) { const all = this.put(p.kind, k.split(',').map(Number) as unknown as Tile); this.lies.set(k, all); this.group.add(...all) }
    if (this.current && !this.own.has('water')) for (const k of live) { const m = this.tile(k.split(',').map(Number) as unknown as Tile, this.current.mat, 0.03); m.renderOrder = 3; this.lies.set(`live ${k}`, [m]); this.group.add(m) }
  }
  /** What a turn would leave there, before it's played. */
  paint(next: { tiles: readonly { at: Tile; kind: GroundKind | null }[]; live: readonly Tile[] } | null) {
    for (const m of this.would.splice(0)) { this.drop(m); if (m.userData['faint']) (m.material as MeshBasicMaterial).dispose() }
    if (!next) return
    const faint = (mat: MeshBasicMaterial) => { const k = mat.clone(); k.opacity = 0.42; return k }
    for (const { at, kind } of next.tiles) if (kind) { const m = this.tile(at, faint(this.look(kind)), 0.02); m.userData['faint'] = true; this.would.push(m); this.group.add(m) }
    if (this.current) for (const at of next.live) { const m = this.tile(at, faint(this.current.mat), 0.034); m.userData['faint'] = true; this.would.push(m); this.group.add(m) }
  }
  private drop(m: Mesh) { m.removeFromParent(); if (m.userData['tall']) m.geometry.dispose() }
  step(camera: Camera, dt: number, still: boolean) {
    if (!still) this.t += dt
    const { t } = this
    if (this.current) { this.current.mat.opacity = still ? 0.7 : 0.5 + Math.sin(t * 47) * 0.2 + Math.sin(t * 13) * 0.2; this.current.map.offset.x = still ? 0 : Math.floor(t * 9) * 0.31 }
    for (const w of this.wires) (w.material as MeshBasicMaterial).color.set(still || Math.sin(t * 31) > -0.3 ? '#d9b8ff' : '#6a4f8c')
    for (const all of this.lies.values()) for (const m of all) if (m.userData['tall']) {
      m.quaternion.copy(camera.quaternion)
      const at = m.userData['at'] as number
      if (m.userData['tall'] === 'fire') m.scale.y = still ? 1 : 0.9 + Math.sin(t * 11 + at) * 0.16
      else m.position.x += still ? 0 : Math.sin(t * 0.8 + at) * 0.0006
    }
  }
  dispose() {
    this.paint(null)
    this.group.traverse((o) => { if ((o as Mesh).isMesh) (o as Mesh).geometry.dispose() })
    for (const m of this.looks.values()) { m.map?.dispose(); m.dispose() }
    for (const w of this.wires) (w.material as MeshBasicMaterial).dispose()
    this.current?.map.dispose(); this.current?.mat.dispose(); this.plane.dispose()
  }
}
