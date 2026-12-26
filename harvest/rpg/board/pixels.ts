// Stand-in figures, drawn in code a pixel at a time until Stand-in Art's land. Each arm is a piece of its own, so a broken
// one can come off. A figure is 48 by 64 pixels with her feet at the bottom middle.
import type { ArmId, ArmSide, Dir } from '@cyber/rules-battle'

export const CELL = { width: 48, height: 64, foot: 60 }
export type Pose = 'stand' | 'breathe' | 'step-a' | 'step-b' | 'aim' | 'hit' | 'kneel'
export interface Cloth { suit: string; trim: string; skin: string; hair: string; /** Ears and a tail. A foe wears a closed helmet. */ kin: boolean; glow: string }
export interface Figure { cloth: Cloth; arms: Readonly<Record<ArmSide, ArmId | null>>; broken: ReadonlySet<'left' | 'right' | 'legs'>; face: Dir; pose: Pose; /** One light at her throat, and the latch at the back. */ collar?: boolean }

const shade = (hex: string, by: number) => {
  const n = parseInt(hex.slice(1), 16)
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(by < 0 ? v * (1 + by) : v + (255 - v) * by))))
  return `rgb(${c.join()})`
}
/** Side on, the arm on the camera's side and the one behind her. The camera is to the south. */
export const nearFar = (face: Dir): readonly [near: ArmSide, far: ArmSide] => (face === 'W' ? ['left', 'right'] : ['right', 'left'])
const STEEL = '#7d8fa3', DARK = '#1b2430'

/** Draws her at (0, 0) of `g`. The west view is the east one mirrored, but not her arms: her right is hers whichever way she
 * looks, so facing west it's the far one, on the side the rules call her right (`fromSide`). */
export function drawFigure(g: CanvasRenderingContext2D, f: Figure) {
  g.save()
  g.imageSmoothingEnabled = false
  if (f.face === 'W') { g.translate(CELL.width, 0); g.scale(-1, 1) }
  const { suit, trim, skin, hair, kin, glow } = f.cloth
  const r = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)) }
  /** A plate lit from the upper left, darker underneath, with its corners off. */
  const plate = (x: number, y: number, w: number, h: number, c: string) => {
    r(x + 1, y, w - 2, h, c); r(x, y + 1, w, h - 2, c)
    r(x + 1, y, w - 2, 1, shade(c, 0.4)); r(x, y + 1, 1, h - 2, shade(c, 0.22)); r(x + w - 1, y + 1, 1, h - 2, shade(c, -0.35)); r(x + 1, y + h - 1, w - 2, 1, shade(c, -0.45))
  }
  const back = f.face === 'N', side = f.face === 'E' || f.face === 'W', kneel = f.pose === 'kneel', aim = f.pose === 'aim'
  const drop = kneel ? 14 : f.pose === 'breathe' || f.pose === 'hit' ? 1 : 0
  if (f.pose === 'hit') g.translate(side ? -3 : 0, 0)
  const dim = shade(suit, -0.25), boots = shade(STEEL, 0.1)

  // --- What hangs behind her
  const tail = () => { if (!kin) return; const c = shade(hair, 0.08); if (side) { r(12, 42 + drop, 5, 3, c); r(10, 44 + drop, 4, 9, c); r(9, 51 + drop, 3, 5, shade(hair, 0.25)) } else { r(33, 43 + drop, 4, 3, c); r(35, 45 + drop, 3, 9, c); r(36, 52 + drop, 2, 4, shade(hair, 0.25)) } }
  if (!back) tail()

  // --- Legs
  const leg = (x: number, lift: number, near = true) => {
    const c = near ? suit : dim
    plate(x + 1, 42, 6, 9 - lift, shade(c, -0.12)); r(x + 2, 48 - lift, 4, 2, trim)
    plate(x, 50 - lift, 8, 10, near ? boots : shade(boots, -0.25)); r(x + 1, 57 - lift, 6, 1, DARK)
  }
  if (kneel) { plate(13, 51, 10, 5, dim); plate(25, 51, 10, 5, dim); plate(11, 55, 12, 5, boots); plate(25, 55, 12, 5, boots) }
  else {
    const s = f.pose === 'step-a' ? 1 : f.pose === 'step-b' ? -1 : 0
    if (side) { leg(18 - s * 4, s < 0 ? 2 : 0, false); leg(22 + s * 4, s > 0 ? 2 : 0) }
    else { leg(15, s > 0 ? 3 : 0); leg(25, s < 0 ? 3 : 0) }
    if (f.broken.has('legs')) { r(16, 49, 16, 2, DARK); r(19, 48, 2, 3, '#ff8a4d'); r(28, 49, 2, 3, '#f0b63f') }
  }

  // --- Weapons, by the hand that holds them
  const weapon = (id: ArmId, x: number, y: number) => {
    if (id === 'rifle' || id === 'machine-gun') {
      const heavy = id === 'machine-gun', long = heavy ? 14 : 19
      if (side) { if (aim) { plate(x - 3, y - 2, long, heavy ? 6 : 4, '#3a4656'); r(x + long - 4, y - 1, 3, 2, glow); r(x + 1, y - 4, 6, 2, STEEL); r(x + 2, y + 2, 3, 4, DARK) } else { plate(x - 1, y - 6, heavy ? 6 : 4, long + 1, '#3a4656'); r(x, y + long - 6, 2, 2, glow) } }
      else if (aim && !back) { plate(x - 1, y - 4, 9, 8, '#3a4656'); r(x + 2, y - 1, 3, 3, glow) }
      else { const up = back && aim ? 20 : 4; plate(x, y - up, heavy ? 6 : 5, long, '#3a4656'); r(x + 1, back && aim ? y - up : y - up + long - 2, 3, 2, glow); r(x + (heavy ? 5 : 4), y - up + 5, 1, 6, STEEL) }
    } else if (id === 'blade') {
      if (side && aim) { r(x, y - 1, 22, 4, '#e6faff'); r(x + 2, y + 2, 21, 1, glow); r(x + 21, y, 2, 2, '#fff'); plate(x - 4, y - 3, 5, 8, '#3a4656') }
      else { const up = aim || back ? 20 : 3; r(x + 1, y - up, 4, 21, '#e6faff'); r(x + 4, y - up, 1, 21, glow); r(x + 2, y - up - (up > 9 ? 2 : -21), 2, 2, '#fff'); plate(x - 1, up > 9 ? y - 1 : y - 5, 8, 4, '#3a4656') }
    } else if (id === 'scattergun') {
      // Short, wide and double-barrelled.
      if (side) { if (aim) { plate(x - 3, y - 3, 12, 4, '#4a4152'); plate(x - 3, y + 1, 12, 4, '#4a4152'); r(x + 7, y - 2, 2, 2, glow); r(x + 7, y + 2, 2, 2, glow) } else { plate(x - 2, y - 4, 4, 13, '#4a4152'); plate(x + 2, y - 4, 4, 13, '#4a4152'); r(x - 1, y + 7, 2, 2, glow); r(x + 3, y + 7, 2, 2, glow) } }
      else { const up = back && aim ? 16 : aim ? 6 : 3; plate(x - 2, y - up, 5, 12, '#4a4152'); plate(x + 3, y - up, 5, 12, '#4a4152'); r(x - 1, back && aim ? y - up : y - up + 10, 3, 2, glow); r(x + 4, back && aim ? y - up : y - up + 10, 3, 2, glow) }
    } else if (id === 'maul') {
      // A hydraulic hammer on a long haft.
      if (side && aim) { r(x - 2, y, 17, 3, '#8a96a3'); plate(x + 12, y - 7, 8, 16, '#56657a'); r(x + 18, y - 6, 2, 14, glow) }
      else { const up = aim || back ? 20 : 2; r(x + 2, y - up, 3, 22, '#8a96a3'); plate(x - 3, up > 9 ? y - up - 3 : y + 12, 13, 8, '#56657a'); r(x - 2, up > 9 ? y - up - 3 : y + 18, 11, 2, glow) }
    } else if (id === 'cannon') {
      // The whole forearm is the barrel.
      if (side) { const low = aim ? 0 : 5; plate(x - 4, y - 6 + low, 22, 11, '#6b4a1c'); r(x + 14, y - 5 + low, 4, 9, '#ffae3d'); r(x + 2, y - 6 + low, 2, 11, '#c98f2b'); r(x + 8, y - 6 + low, 2, 11, '#c98f2b') }
      else { plate(x - 3, y - 6, 13, 16, '#6b4a1c'); r(x - 1, y + 6, 9, 4, '#ffae3d'); r(x - 3, y, 13, 2, '#c98f2b') }
    } else if (id === 'plate') {
      if (side) { plate(x + 2, y - 15, 5, 24, '#a9b9c9'); r(x + 6, y - 12, 1, 18, '#e6f0f8') }
      else { plate(x - 2, y - 15, 12, 24, '#a9b9c9'); r(x, y - 12, 8, 2, '#e6f0f8') }
    } else if (id === 'loader') {
      // Two forks and a clamp: made for crates.
      if (side) { const low = aim ? 0 : 8; plate(x - 3, y - 4 + low, 8, 10, '#c98f2b'); r(x + 5, y - 3 + low, 13, 2, STEEL); r(x + 5, y + 4 + low, 13, 2, STEEL); r(x + 17, y - 3 + low, 2, 2, '#fff2c0'); r(x + 17, y + 4 + low, 2, 2, '#fff2c0') }
      else { const up = back && aim ? 18 : aim ? 4 : 0; plate(x - 2, y - up - 2, 11, 9, '#c98f2b'); r(x - 1, y - up + 7, 2, 11, STEEL); r(x + 6, y - up + 7, 2, 11, STEEL); r(x, y - up + 1, 7, 1, DARK) }
    } else if (id === 'shield') {
      if (side) { plate(x + 3, y - 17, 6, 28, shade(suit, 0.3)); r(x + 8, y - 13, 1, 20, trim) }
      else { plate(x - 3, y - 17, 14, 28, shade(suit, 0.3)); r(x, y - 14, 8, 2, trim); r(x + 3, y - 10, 2, 14, trim); r(x - 2, y + 6, 12, 1, shade(suit, -0.2)) }
    }
  }
  const arm = (which: ArmSide, x: number, near: boolean) => {
    const id = f.arms[which], y = 27 + drop, steel = near ? STEEL : shade(STEEL, -0.3)
    if (f.broken.has(which)) { plate(x, y, 7, 5, DARK); r(x + 1, y + 4, 2, 3, '#f0b63f'); r(x + 4, y + 4, 1, 4, '#ff7a4d'); r(x + 3, y + 6, 1, 1, '#fff2c0'); return }
    const raised = aim && !!id && id !== 'shield'
    if (raised && side) { plate(x + 3, y + 3, 12, 6, steel); weapon(id, x + 14, y + 5) }
    else if (raised) { plate(x, y + 3, 7, 7, steel); weapon(id, x, y + 9) }
    else { plate(x, y + 4, 7, 12, steel); r(x + 1, y + 13, 5, 3, kin ? skin : DARK); if (id) weapon(id, x, y + 15) }
    plate(x - 1, y - 2, 9, 8, near ? suit : dim); r(x, y + 3, 7, 1, trim)
  }

  const [near, far] = nearFar(f.face)
  if (side) arm(far, 16, false)
  else arm(back ? 'left' : 'right', 8, true)

  // --- Body
  const bx = side ? 17 : 15, bw = side ? 14 : 18
  plate(bx, 26 + drop, bw, 15, suit); plate(bx - 1, 39 + drop, bw + 2, 6, shade(suit, -0.18)); r(bx + 1, 42 + drop, bw - 2, 1, trim)
  if (back) { plate(17, 28 + drop, 14, 11, boots); r(19, 31 + drop, 10, 1, glow); r(19, 34 + drop, 10, 1, DARK); r(19, 36 + drop, 10, 1, DARK) }
  else {
    r(side ? 25 : 20, 27 + drop, side ? 5 : 8, 1, trim); r(side ? 25 : 21, 30 + drop, side ? 5 : 6, 6, DARK); r(side ? 26 : 22, 31 + drop, side ? 4 : 4, 4, glow); r(side ? 27 : 23, 32 + drop, 2, 2, '#ffffff')
    if (!side) { r(16, 36 + drop, 4, 1, shade(suit, 0.3)); r(28, 36 + drop, 4, 1, shade(suit, 0.3)) }
  }

  // --- Head
  const hy = 9 + drop
  if (kin) {
    const lit = shade(hair, 0.3), low = shade(hair, -0.3)
    for (const x of side ? [19, 25] : [16, 28]) { r(x, hy - 6, 4, 7, hair); r(x + 1, hy - 8, 2, 2, hair); r(x + (side ? 2 : x === 16 ? 2 : 1), hy - 5, 1, 5, '#eab0b4') }
    if (back) {
      r(15, hy, 18, 17, hair); r(14, hy + 3, 20, 12, hair); r(16, hy, 15, 1, lit); r(16, hy + 16, 16, 9, hair); r(18, hy + 24, 12, 3, low)
      for (const x of [18, 23, 28]) r(x, hy + 5, 1, 19, low)
      r(20, hy + 2, 6, 1, lit)
    } else {
      r(side ? 15 : 14, hy + 2, side ? 10 : 20, 15, low)
      plate(side ? 20 : 16, hy + 5, side ? 13 : 16, 12, skin)
      r(side ? 16 : 15, hy, 18, 6, hair); r(16, hy - 1, 15, 2, hair); r(side ? 18 : 17, hy, 11, 1, lit)
      if (side) { r(15, hy + 3, 7, 15, hair); r(14, hy + 8, 3, 14, hair); r(27, hy + 5, 3, 3, hair); r(32, hy + 4, 2, 3, hair) }
      else { r(14, hy + 4, 3, 15, hair); r(31, hy + 4, 3, 15, hair); r(18, hy + 5, 3, 3, hair); r(23, hy + 5, 3, 2, hair); r(28, hy + 5, 3, 3, hair) }
      const shut = f.pose === 'hit' || kneel, eye = (x: number) => { if (shut) r(x, hy + 12, 3, 1, DARK); else { r(x, hy + 9, 3, 4, '#fff'); r(x + (side ? 1 : 0), hy + 9, 2, 4, DARK); r(x + (side ? 1 : 0), hy + 9, 1, 1, '#fff'); r(x, hy + 8, 3, 1, low) } }
      if (side) { eye(28); r(24, hy + 13, 2, 1, '#e99a8c') }
      else { eye(18); eye(27); r(17, hy + 13, 2, 1, '#e99a8c'); r(29, hy + 13, 2, 1, '#e99a8c') }
      if (shut) r(side ? 29 : 23, hy + 15, 2, 1, '#8c3b3b')
    }
    plate(side ? 16 : 12, hy + 9, 4, 5, STEEL); r(side ? 17 : 13, hy + 11, 2, 1, glow)
  } else {
    const c = shade(suit, -0.3)
    r(22, hy - 4, 4, 5, trim); r(23, hy - 6, 2, 3, trim)
    plate(15, hy, 18, 16, c); plate(16, hy + 12, 16, 6, shade(c, -0.2)); r(17, hy + 2, 14, 1, shade(c, 0.3))
    if (back) { r(18, hy + 6, 12, 2, DARK); r(18, hy + 10, 12, 1, DARK) }
    else { r(side ? 22 : 17, hy + 6, side ? 12 : 14, 5, DARK); if (!kneel) { r(side ? 25 : 18, hy + 7, side ? 8 : 12, 2, glow); r(side ? 29 : 22, hy + 7, 3, 2, '#ffe2dc') } }
  }
  if (f.collar) {
    const cx = side ? 17 : 16, w = side ? 13 : 16
    r(cx, 24 + drop, w, 4, '#12161d'); r(cx, 24 + drop, w, 1, '#56606d')
    if (back) { r(20, 24 + drop, 8, 4, '#3a1512'); r(22, 25 + drop, 4, 2, '#ff3b30'); r(19, 23 + drop, 1, 6, '#8a96a3'); r(28, 23 + drop, 1, 6, '#8a96a3') }
    else r(side ? 27 : 23, 25 + drop, 3, 2, '#ff3b30')
  }
  if (back) tail()
  if (side) arm(near, 21, true)
  else arm(back ? 'right' : 'left', 33, true)
  g.restore()
}

/** Puts a dark line round what's drawn, so she reads against any floor. */
export function outline(c: HTMLCanvasElement, colour = [8, 12, 20]) {
  const g = c.getContext('2d')!, { width: w, height: h } = c, src = g.getImageData(0, 0, w, h), out = g.createImageData(w, h)
  out.data.set(src.data)
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && src.data[(y * w + x) * 4 + 3]! > 100
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    if (solid(x, y) || !(solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) continue
    out.data.set([colour[0]!, colour[1]!, colour[2]!, 255], (y * w + x) * 4)
  }
  g.putImageData(out, 0, 0)
}

export function figureCanvas(f: Figure): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = CELL.width; c.height = CELL.height
  drawFigure(c.getContext('2d')!, f)
  outline(c)
  return c
}
/** Her head and shoulders, for the turn strip and her card. */
export function faceUrl(cloth: Cloth): string {
  const all = figureCanvas({ cloth, arms: { left: null, right: null }, broken: new Set(), face: 'S', pose: 'stand' })
  const c = document.createElement('canvas')
  c.width = c.height = 24
  const g = c.getContext('2d')!
  g.imageSmoothingEnabled = false
  g.drawImage(all, 12, 3, 24, 24, 0, 0, 24, 24)
  return c.toDataURL()
}
