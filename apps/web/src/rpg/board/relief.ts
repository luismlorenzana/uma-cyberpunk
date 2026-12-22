// Light on a flat figure: a low relief read off her outline, and a rim on the side the key light comes from. uma-stage has
// both inside its look path (LK1) and doesn't export them; if it ever does, this file goes.
import { Color, type MeshStandardMaterial } from 'three'

export const RIM = { strength: { value: 0.9 }, dir: { value: [-0.6, 0.8] }, colour: { value: new Color('#a8dcff') } }

export function silhouetteNormals(src: HTMLCanvasElement, rim: number): HTMLCanvasElement {
  const { width: w, height: h } = src, alpha = src.getContext('2d')!.getImageData(0, 0, w, h).data
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && alpha[(y * w + x) * 4 + 3]! > 127
  /** How far in from the edge, up to `rim` pixels, as 0 to 1. */
  const depth = (x: number, y: number) => {
    if (!solid(x, y)) return 0
    for (let r = 1; r < rim; r += 1) if (!solid(x - r, y) || !solid(x + r, y) || !solid(x, y - r) || !solid(x, y + r)) return r / rim
    return 1
  }
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const g = c.getContext('2d')!, out = g.createImageData(w, h)
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const nx = depth(x - 1, y) - depth(x + 1, y), ny = depth(x, y + 1) - depth(x, y - 1), l = Math.hypot(nx, ny, 0.6)
    out.data.set([(nx / l) * 127 + 128, (ny / l) * 127 + 128, (0.6 / l) * 127 + 128, 255], (y * w + x) * 4)
  }
  g.putImageData(out, 0, 0)
  return c
}

export function rimmed(mat: MeshStandardMaterial) {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { rimStrength: RIM.strength, rimDir: RIM.dir, rimColour: RIM.colour })
    shader.fragmentShader = `uniform float rimStrength; uniform vec2 rimDir; uniform vec3 rimColour;\n${shader.fragmentShader.replace('#include <opaque_fragment>', `
      #ifdef USE_NORMALMAP_TANGENTSPACE
        float rimEdge = smoothstep(0.08, 0.4, length(mapN.xy));
        float rimSide = max(dot(normalize(mapN.xy + vec2(1e-5)), normalize(rimDir)), 0.0);
        outgoingLight += rimColour * (0.25 + diffuseColor.rgb) * rimEdge * rimSide * rimStrength;
      #endif
      #include <opaque_fragment>`)}`
  }
  mat.customProgramCacheKey = () => 'cyber-rim'
}
