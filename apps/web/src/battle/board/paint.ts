// Painted by hand in code: the port's plates, walls and signs, at 32 pixels a tile, the same density as the figures.
import { CanvasTexture, NearestFilter, RepeatWrapping, SRGBColorSpace, type Texture } from 'three'

type Pen = (x: number, y: number, w: number, h: number, colour: string) => void
/** A small seeded stream, so the port looks the same every time. */
export function stream(seed: number) {
  let n = seed >>> 0
  return () => { n = (Math.imul(n ^ (n >>> 15), 2246822507) + 0x9e3779b9) >>> 0; return ((n ^ (n >>> 13)) >>> 0) / 0x1_0000_0000 }
}
export function painted(width: number, height: number, draw: (r: Pen, g: CanvasRenderingContext2D) => void, repeat?: [number, number]): Texture {
  const c = document.createElement('canvas')
  c.width = width; c.height = height
  const g = c.getContext('2d')!
  g.imageSmoothingEnabled = false
  draw((x, y, w, h, colour) => { g.fillStyle = colour; g.fillRect(x, y, w, h) }, g)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.magFilter = NearestFilter
  t.anisotropy = 4
  if (repeat) { t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(...repeat) }
  return t
}

const pick = (roll: () => number, all: readonly string[]) => all[Math.floor(roll() * all.length)]!

/** A deck plate: panels, seams, rivets, scuffs. `lit` is the ledge's cleaner steel. */
export const deck = (seed: number, lit = false) => painted(32, 32, (r) => {
  const roll = stream(seed * 7919 + (lit ? 5 : 1))
  const base = lit ? ['#6d7f90', '#728596', '#687a8b'] : ['#46566a', '#4a5b6f', '#425165']
  r(0, 0, 32, 32, pick(roll, base))
  const split = roll() > 0.5
  if (split) { r(0, 0, 16, 32, pick(roll, base)); r(15, 0, 1, 32, lit ? '#4d5c6b' : '#2c3848'); r(16, 0, 1, 32, lit ? '#8a9cad' : '#5d7086') }
  for (let i = 0; i < 26; i += 1) r(Math.floor(roll() * 31), Math.floor(roll() * 31), 1 + Math.floor(roll() * 3), 1, roll() > 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.13)')
  if (roll() > 0.62) { const x = 5 + Math.floor(roll() * 14), y = 6 + Math.floor(roll() * 14); r(x, y, 9, 3, 'rgba(120,70,40,.35)'); r(x + 2, y + 3, 5, 2, 'rgba(120,70,40,.25)') }
  r(0, 0, 32, 1, lit ? '#93a6b7' : '#61748a'); r(0, 0, 1, 32, lit ? '#8497a8' : '#566a80')
  r(0, 31, 32, 1, lit ? '#3f4d5b' : '#232d3b'); r(31, 0, 1, 32, lit ? '#445261' : '#273242')
  for (const [x, y] of [[3, 3], [28, 3], [3, 28], [28, 28]] as const) { r(x, y, 1, 1, lit ? '#a9bccd' : '#7488a0'); r(x, y + 1, 1, 1, '#1d2633') }
})
/** The edge of a drop: yellow and black, worn. */
export const hazard = () => painted(32, 8, (r, g) => {
  r(0, 0, 32, 8, '#d9a02c')
  g.fillStyle = '#1a1d24'
  for (let x = -8; x < 40; x += 16) { g.beginPath(); g.moveTo(x, 8); g.lineTo(x + 8, 0); g.lineTo(x + 16, 0); g.lineTo(x + 8, 8); g.fill() }
  r(0, 0, 32, 1, 'rgba(255,240,190,.5)'); r(6, 3, 5, 1, 'rgba(60,40,20,.5)'); r(21, 5, 6, 1, 'rgba(60,40,20,.5)')
}, [1, 1])
/** The face of a step, or a wall: ribs, a pipe, a grille. */
export const wall = (seed: number) => painted(32, 32, (r) => {
  const roll = stream(seed * 104729)
  r(0, 0, 32, 32, '#37465a')
  for (let x = 0; x < 32; x += 8) { r(x, 0, 1, 32, '#50637a'); r(x + 7, 0, 1, 32, '#222c3a') }
  if (roll() > 0.5) { r(0, 9, 32, 4, '#5b6c80'); r(0, 9, 32, 1, '#8296ac'); r(0, 12, 32, 1, '#2a3544'); r(12, 7, 4, 8, '#4a5a6d') }
  else for (let y = 8; y < 22; y += 3) { r(6, y, 20, 1, '#1c2531'); r(6, y + 1, 20, 1, '#4b5c71') }
  r(0, 30, 32, 2, '#1d2633')
})
/** A warehouse front: shutters, windows with somebody in, a row of lamps. */
export const warehouse = (seed: number) => painted(256, 112, (r) => {
  const roll = stream(seed)
  r(0, 0, 256, 112, '#1e2a3a')
  for (let x = 0; x < 256; x += 16) { r(x, 0, 1, 112, '#2b3a4e'); r(x + 15, 0, 1, 112, '#141d29') }
  r(0, 0, 256, 5, '#33455c'); r(0, 5, 256, 2, '#101722')
  for (let x = 8; x < 250; x += 26) for (const y of [16, 38]) {
    const lit = roll()
    r(x - 1, y - 1, 16, 14, '#0f1620'); r(x, y, 14, 12, lit > 0.55 ? pick(roll, ['#ffc56b', '#ffdf9a', '#ffb15a']) : lit > 0.4 ? '#3d7f95' : '#17212e')
    r(x + 6, y, 1, 12, '#0f1620'); r(x, y + 5, 14, 1, '#0f1620')
  }
  for (const x of [22, 96, 170]) { r(x, 62, 56, 50, '#2a3a4e'); for (let y = 64; y < 112; y += 4) { r(x, y, 56, 1, '#3c5069'); r(x, y + 3, 56, 1, '#19232f') } r(x - 2, 60, 60, 3, '#46607c') }
})
/** The port across the water, with its lights on. */
export const skyline = (seed: number) => painted(512, 128, (r) => {
  const roll = stream(seed)
  for (const [base, tint, lit] of [[96, '#152238', 0.1], [118, '#0f1a2b', 0.22]] as const) for (let x = 0; x < 512;) {
    const w = 14 + Math.floor(roll() * 30), h = 18 + Math.floor(roll() * (base === 96 ? 70 : 52))
    r(x, base - h, w, h + 40, tint)
    if (roll() > 0.7) { r(x + (w >> 1), base - h - 12, 1, 12, tint); r(x + (w >> 1), base - h - 13, 1, 1, '#ff5a4d') }
    for (let y = base - h + 3; y < base - 2; y += 4) for (let k = x + 2; k < x + w - 2; k += 4) if (roll() < lit) r(k, y, 2, 1, pick(roll, ['#ffcf83', '#ffcf83', '#7fd8ea', '#ff9fb8']))
    x += w + Math.floor(roll() * 4)
  }
  // Two gantry cranes.
  for (const x of [120, 366]) { r(x, 34, 3, 84, '#1f2f47'); r(x + 22, 34, 3, 84, '#1f2f47'); r(x - 34, 32, 84, 3, '#2a3d59'); r(x - 30, 35, 1, 30, '#2a3d59'); r(x - 36, 64, 13, 8, '#a8553c'); r(x + 10, 30, 2, 2, '#ff5a4d') }
})
/** What a tile's overlay looks like, drawn once a kind and tinted by nothing. */
export const MARK_KINDS = ['reach', 'front', 'side', 'back', 'here', 'danger', 'hint', 'open', 'exit', 'use', 'watch'] as const
export type Mark = (typeof MARK_KINDS)[number]
const MARKS: Record<Mark, [edge: string, fill: string]> = {
  reach: ['rgba(120,220,240,.42)', 'rgba(70,190,220,.15)'],
  /** Where a strike would meet her shield, come from the side, or land behind her. */
  front: ['rgba(255,120,100,.85)', 'rgba(224,96,76,.26)'],
  side: ['rgba(255,206,92,.95)', 'rgba(240,182,63,.3)'],
  back: ['rgba(140,255,170,1)', 'rgba(88,220,130,.36)'],
  here: ['rgba(255,255,255,1)', 'rgba(150,235,255,.3)'],
  danger: ['rgba(255,90,77,.9)', 'rgba(224,96,76,.0)'],
  hint: ['rgba(255,240,180,1)', 'rgba(255,214,110,.4)'],
  /** Where a Collar opens from, and the way out. */
  open: ['rgba(255,255,255,1)', 'rgba(141,255,184,.5)'],
  exit: ['rgba(141,255,184,1)', 'rgba(141,255,184,.22)'],
  /** Beside something she could set off. */
  use: ['rgba(214,180,255,1)', 'rgba(199,155,255,.34)'],
  /** Where a gun's waiting for the first of you to walk in. */
  watch: ['rgba(255,140,90,.8)', 'rgba(255,120,80,.12)'],
}
/** Three by five, for the level of a tile. */
const DIGIT: Readonly<Record<number, readonly string[]>> = { 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['##.', '..#', '.#.', '#..', '###'], 3: ['##.', '..#', '.#.', '..#', '##.'], 4: ['#.#', '#.#', '###', '..#', '..#'] }
/** `level` is written in the corner of a tile that's off the ground floor. */
export const mark = (kind: Mark, level = 0) => painted(32, 32, (r, g) => {
  const [edge, fill] = MARKS[kind]
  r(2, 2, 28, 28, fill)
  DIGIT[level]?.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') r(6 + x * 2, 18 + y * 2, 2, 2, 'rgba(255,255,255,.92)') }))
  if (kind === 'danger') { g.save(); g.beginPath(); g.rect(2, 2, 28, 28); g.clip(); g.strokeStyle = 'rgba(255,90,77,.75)'; g.lineWidth = 4; for (let x = -32; x < 40; x += 10) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 32, 0); g.stroke() } g.restore() }
  if (kind === 'watch') { for (let k = 5; k < 30; k += 6) r(k, 15, 3, 2, edge); r(15, 5, 2, 22, 'rgba(255,140,90,.45)'); return }
  if (kind === 'reach') { for (const [x, y, w, h] of [[2, 2, 28, 1], [2, 29, 28, 1], [2, 2, 1, 28], [29, 2, 1, 28]] as const) r(x, y, w, h, edge); return }
  // Corners only, so the tile and whoever stands on it stay readable.
  for (const [x, y, w, h] of [[2, 2, 9, 2], [2, 2, 2, 9], [21, 2, 9, 2], [28, 2, 2, 9], [2, 28, 9, 2], [2, 21, 2, 9], [21, 28, 9, 2], [28, 21, 2, 9]] as const) r(x, y, w, h, edge)
})
/** A soft round glow. */
export const glow = (colour: string) => painted(64, 64, (_, g) => {
  const c = g.createRadialGradient(32, 32, 1, 32, 32, 32)
  c.addColorStop(0, colour); c.addColorStop(0.25, `${colour}88`); c.addColorStop(1, `${colour}00`)
  g.fillStyle = c; g.fillRect(0, 0, 64, 64)
})
/** A chevron along the floor: the way she's being marched. Bright where her next turn takes her. */
export const chevron = (hot: boolean) => painted(32, 32, (_, g) => {
  g.strokeStyle = hot ? 'rgba(255,96,80,1)' : 'rgba(255,96,80,.5)'; g.lineWidth = hot ? 5 : 3; g.lineJoin = 'miter'
  for (const x of hot ? [7, 17] : [12]) { g.beginPath(); g.moveTo(x, 8); g.lineTo(x + 8, 16); g.lineTo(x, 24); g.stroke() }
})
/** Current running over water: forked lines, and nothing between them. */
export const arcs = () => painted(256, 160, (_, g) => {
  const roll = stream(77)
  for (let n = 0; n < 16; n += 1) {
    let x = roll() * 256, y = roll() * 160
    g.strokeStyle = n % 3 ? 'rgba(199,155,255,.8)' : 'rgba(255,255,255,1)'; g.lineWidth = n % 3 ? 1.5 : 2.5; g.beginPath(); g.moveTo(x, y)
    for (let i = 0; i < 7; i += 1) { x += (roll() - 0.5) * 44; y += (roll() - 0.5) * 26; g.lineTo(x, y) }
    g.stroke()
  }
})
