// The camera, in one place (RG22): one good view of each board, a dive for a strike, and how both fit a phone. To let the
// board turn, give BOARD_VIEW.azimuth quarter steps here; the board, picking and overlays all follow the camera.
import { Vector3, type PerspectiveCamera } from 'three'

export interface View { elevation: number; azimuth: number; distance: number; target: readonly [number, number, number] }
export const FOV = 22
export const BOARD_VIEW = { elevation: 41, azimuth: 0 }
/** Beside the two of them, low, for about a second. */
export const STRIKE_VIEW = { elevation: 17, distance: 11.5, swing: 24 }
/** The part of the screen the board may fill, leaving room for the strip, the card and the buttons: 0 to 1 from the top left. */
export const SAFE = { left: 0.03, right: 0.97, top: 0.16, bottom: 0.9 }

export function place(camera: PerspectiveCamera, view: View) {
  const e = (view.elevation * Math.PI) / 180, a = (view.azimuth * Math.PI) / 180, [x, y, z] = view.target
  camera.position.set(x + view.distance * Math.cos(e) * Math.sin(a), y + view.distance * Math.sin(e), z + view.distance * Math.cos(e) * Math.cos(a))
  camera.lookAt(x, y, z)
  camera.updateMatrixWorld()
}
/** A pinch's second size (definition §15, "The camera"): the same view, nearer in. */
export const nearView = (v: View): View => ({ ...v, distance: v.distance * 0.72 })
/** A two-finger pull's flat plan: straight down on the board, every tile its own square, with the heights written on. */
export const planView = (v: View): View => ({ ...v, elevation: 88, distance: v.distance * 1.08 })
/** Two fingers on the board, from where they started to where they are: a pinch (wider is nearer in), a pull down to the flat plan and
 * up out of it, or nothing yet. A pull has to be mostly a pull, so a pinch that drifts isn't one. */
export function readGesture(from: { apart: number; y: number }, to: { apart: number; y: number }): { near: boolean } | { flat: boolean } | null {
  const wider = to.apart - from.apart, down = to.y - from.y
  if (Math.abs(wider) > 40) return { near: wider > 0 }
  if (Math.abs(down) > 60 && Math.abs(wider) < 30) return { flat: down > 0 }
  return null
}
export const between = (a: View, b: View, t: number): View => {
  const mix = (x: number, y: number) => x + (y - x) * t
  return { elevation: mix(a.elevation, b.elevation), azimuth: mix(a.azimuth, b.azimuth), distance: mix(a.distance, b.distance), target: [mix(a.target[0], b.target[0]), mix(a.target[1], b.target[1]), mix(a.target[2], b.target[2])] }
}

/** The nearest view that keeps every point inside the safe part of the screen. */
export function fit(camera: PerspectiveCamera, points: readonly Vector3[], middle: readonly [number, number, number]): View {
  let view: View = { ...BOARD_VIEW, distance: 20, target: middle }
  const p = new Vector3()
  const box = (v: View) => {
    place(camera, v)
    const b = { left: 1, right: 0, top: 1, bottom: 0 }
    for (const q of points) {
      p.copy(q).project(camera)
      const x = (p.x + 1) / 2, y = (1 - p.y) / 2
      b.left = Math.min(b.left, x); b.right = Math.max(b.right, x); b.top = Math.min(b.top, y); b.bottom = Math.max(b.bottom, y)
    }
    return b
  }
  let near = 6, far = 70
  for (let i = 0; i < 22; i += 1) {
    const distance = (near + far) / 2
    view = { ...view, distance }
    // Slide the board to the middle of the safe part, then see whether it's small enough.
    for (let k = 0; k < 4; k += 1) {
      const b = box(view)
      const dx = (b.left + b.right) / 2 - (SAFE.left + SAFE.right) / 2, dy = (b.top + b.bottom) / 2 - (SAFE.top + SAFE.bottom) / 2
      const high = 2 * distance * Math.tan((camera.fov * Math.PI) / 360)
      view = { ...view, target: [view.target[0] + dx * high * camera.aspect, view.target[1], view.target[2] + (dy * high) / Math.sin((view.elevation * Math.PI) / 180)] }
    }
    const b = box(view)
    if (b.right - b.left <= SAFE.right - SAFE.left && b.bottom - b.top <= SAFE.bottom - SAFE.top) far = distance
    else near = distance
  }
  return { ...view, distance: far }
}
