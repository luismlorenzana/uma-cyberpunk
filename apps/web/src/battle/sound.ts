// Every moment that needs a sound, by the names in docs/rpg/definition.md §15. The engine's player and Stand-in Art's files
// take over when they land (`effect/<name>` slots); until then these are made here, on the spot, so a hit is never silent.

export type SoundName =
  | 'turn.yours' | 'tile.pick' | 'turn.confirm' | 'rewind' | 'step.light' | 'step.heavy' | 'climb'
  | 'charge.1' | 'charge.2' | 'charge.3' | 'charge.spill'
  | 'shot.rifle' | 'shot.burst' | 'swing.blade' | 'hit.arm' | 'hit.legs' | 'hit.core' | 'hit.dull'
  | 'break.arm' | 'break.legs' | 'kneel' | 'join' | 'cover' | 'counter' | 'lock' | 'door' | 'collar.open' | 'part.fit' | 'foe.windup' | 'foe.blow' | 'foe.cancel' | 'radio.open' | 'salvage' | 'music.won' | 'music.lost'
  /** The bridge's own (§15): the ground fight's family, bigger and further away. */
  | 'ship.fire' | 'ship.shield' | 'ship.break' | 'ship.alongside'

export interface Sounds {
  play(name: SoundName): void
  /** The fight's music in layers: 0 off, 1 calm, 2 someone's in trouble, 3 the count is close. */
  music(layer: 0 | 1 | 2 | 3): void
  /** The hum under a big attack, 0 to 1. 0 cuts it dead. */
  hum(level: number): void
  close(): void
}
export const SILENT: Sounds = { play: () => {}, music: () => {}, hum: () => {}, close: () => {} }

/** F minor pentatonic, so a held Charge always agrees with the music. */
const NOTE = { f1: 43.65, c2: 65.41, f2: 87.31, ab2: 103.83, c3: 130.81, eb3: 155.56, f3: 174.61, ab4: 415.3, c5: 523.25, eb5: 622.25, f5: 698.46 }

export function standInSounds(volume = { music: 0.5, effects: 0.85 }): Sounds {
  let ctx: AudioContext | null = null, fx: GainNode, songs: GainNode, noise: AudioBuffer
  let layer = 0, beat = 0, next = 0, timer = 0
  let drone: { a: OscillatorNode; b: OscillatorNode; filter: BiquadFilterNode; gain: GainNode } | null = null

  /** A phone allows sound only after a touch, so nothing is made before one. */
  const wake = () => {
    if (ctx) { if (ctx.state === 'suspended') void ctx.resume(); return ctx }
    try { ctx = new AudioContext() } catch { return null }
    const squash = ctx.createDynamicsCompressor()
    squash.connect(ctx.destination)
    fx = ctx.createGain(); fx.gain.value = volume.effects; fx.connect(squash)
    songs = ctx.createGain(); songs.gain.value = volume.music; songs.connect(squash)
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const d = noise.getChannelData(0)
    let n = 22222
    for (let i = 0; i < d.length; i += 1) { n = (n * 16807) % 2147483647; d[i] = (n / 2147483647) * 2 - 1 }
    return ctx
  }
  const env = (at: number, peak: number, length: number, to: AudioNode, attack = 0.003) => {
    const g = ctx!.createGain()
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + length)
    g.connect(to)
    return g
  }
  const tone = (hz: number, to: number, length: number, peak: number, type: OscillatorType = 'triangle', delay = 0, out: AudioNode = fx) => {
    const at = ctx!.currentTime + delay, o = ctx!.createOscillator()
    o.type = type; o.frequency.setValueAtTime(hz, at); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + length)
    o.connect(env(at, peak, length, out)); o.start(at); o.stop(at + length + 0.02)
  }
  const hiss = (hz: number, to: number, length: number, peak: number, q = 1, delay = 0, type: BiquadFilterType = 'bandpass', out: AudioNode = fx) => {
    const at = ctx!.currentTime + delay, s = ctx!.createBufferSource(), f = ctx!.createBiquadFilter()
    s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(hz, at); f.frequency.exponentialRampToValueAtTime(Math.max(30, to), at + length)
    s.connect(f); f.connect(env(at, peak, length, out)); s.start(at); s.stop(at + length + 0.02)
  }
  /** Struck metal: a few tones that don't agree with each other. */
  const clang = (hz: number, length: number, peak: number, delay = 0) => { for (const [m, k] of [[1, 1], [1.483, 0.7], [2.13, 0.5], [2.87, 0.35]] as const) tone(hz * m, hz * m * 0.985, length * (1.1 - m * 0.2), peak * k, 'square', delay) }

  const MADE: Record<SoundName, () => void> = {
    'turn.yours': () => { tone(NOTE.c5, NOTE.c5, 0.14, 0.2); tone(NOTE.f5, NOTE.f5, 0.26, 0.2, 'triangle', 0.09) },
    'tile.pick': () => tone(900, 760, 0.05, 0.17, 'square'),
    'turn.confirm': () => { hiss(2400, 900, 0.06, 0.6); tone(180, 120, 0.1, 0.4, 'square') },
    rewind: () => { hiss(500, 5200, 0.55, 1, 2); tone(300, 1300, 0.5, 0.16, 'sawtooth') },
    'step.light': () => { hiss(1700, 700, 0.06, 0.5, 1.5); tone(120, 80, 0.07, 0.3) },
    'step.heavy': () => { hiss(700, 200, 0.09, 0.25); tone(75, 45, 0.12, 0.4) },
    climb: () => { hiss(900, 2600, 0.16, 0.6, 3); tone(140, 220, 0.13, 0.22, 'sawtooth') },
    'charge.1': () => { tone(NOTE.ab4, NOTE.ab4, 0.36, 0.3); tone(NOTE.ab4 * 2, NOTE.ab4 * 2, 0.16, 0.04, 'sine') },
    'charge.2': () => { tone(NOTE.c5, NOTE.c5, 0.38, 0.3); tone(NOTE.c5 * 2, NOTE.c5 * 2, 0.18, 0.04, 'sine') },
    'charge.3': () => { tone(NOTE.eb5, NOTE.eb5, 0.46, 0.32); tone(NOTE.eb5 * 2, NOTE.eb5 * 2, 0.25, 0.05, 'sine') },
    'charge.spill': () => { for (const [i, hz] of [NOTE.eb5, NOTE.c5, NOTE.ab4].entries()) tone(hz, hz * 0.5, 0.2, 0.1, 'triangle', i * 0.06) },
    'shot.rifle': () => { hiss(5200, 500, 0.16, 0.9, 0.6, 0, 'lowpass'); tone(420, 60, 0.13, 0.6, 'sawtooth'); hiss(1500, 300, 0.4, 0.12, 0.7, 0.05) },
    'shot.burst': () => { hiss(3600, 700, 0.07, 0.6, 0.7, 0, 'lowpass'); tone(260, 80, 0.06, 0.35, 'square') },
    'swing.blade': () => { hiss(900, 7200, 0.17, 1.6, 1.4); tone(1300, 2600, 0.12, 0.12, 'sine') },
    'hit.arm': () => { clang(410, 0.2, 0.17); hiss(3000, 900, 0.07, 0.4) },
    'hit.legs': () => { clang(250, 0.17, 0.17); tone(150, 70, 0.12, 0.35) },
    'hit.core': () => { clang(165, 0.55, 0.2); tone(82, 48, 0.3, 0.7, 'sine'); hiss(1800, 300, 0.1, 0.4) },
    /** The thud that says "wrong side". */
    'hit.dull': () => { tone(130, 62, 0.14, 0.6, 'sine'); hiss(420, 160, 0.09, 0.35) },
    'break.arm': () => { hiss(6500, 400, 0.4, 1, 0.5, 0, 'lowpass'); clang(300, 0.7, 0.26); tone(110, 32, 0.5, 0.9, 'sawtooth'); clang(520, 0.35, 0.15, 0.34); tone(90, 45, 0.16, 0.6, 'sine', 0.34) },
    'break.legs': () => { hiss(4200, 300, 0.35, 0.9, 0.5, 0, 'lowpass'); tone(100, 30, 0.45, 0.9, 'sawtooth') },
    kneel: () => { tone(260, 34, 0.75, 0.3, 'sawtooth'); tone(70, 38, 0.3, 0.8, 'sine', 0.42); hiss(500, 120, 0.25, 0.4, 1, 0.42) },
    join: () => { tone(NOTE.f5, NOTE.f5 * 1.5, 0.15, 0.24, 'square'); hiss(2500, 6000, 0.14, 0.6, 1.5) },
    cover: () => { hiss(1200, 4200, 0.1, 0.7, 2); clang(230, 0.4, 0.2, 0.06); tone(NOTE.c5, NOTE.f5, 0.18, 0.18, 'triangle', 0.05) },
    lock: () => { tone(900, 220, 0.12, 0.2, 'square'); clang(340, 0.22, 0.14, 0.08); clang(340, 0.18, 0.1, 0.17) },
    door: () => { hiss(900, 240, 0.35, 0.5, 1.5); clang(120, 0.6, 0.26, 0.24); tone(70, 34, 0.4, 0.8, 'sine', 0.24) },
    /** A strain, a click, and then the first open chord in the fight. */
    'collar.open': () => { tone(180, 720, 0.5, 0.16, 'sawtooth'); hiss(600, 5200, 0.5, 0.5, 3); clang(880, 0.16, 0.16, 0.52); for (const [i, hz] of [NOTE.f3, NOTE.c5 / 2, NOTE.ab4, NOTE.c5, NOTE.f5].entries()) tone(hz, hz, 1.5, 0.12, 'triangle', 0.6 + i * 0.07) },
    'part.fit': () => { hiss(1500, 500, 0.12, 0.5, 2); clang(260, 0.25, 0.18, 0.1); clang(390, 0.2, 0.12, 0.2) },
    counter: () => tone(620, 310, 0.16, 0.28, 'square'),
    'foe.windup': () => tone(NOTE.f1 * 2, NOTE.c3, 0.6, 0.25, 'sawtooth'),
    'foe.blow': () => { hiss(7000, 60, 1.3, 1.2, 0.4, 0, 'lowpass'); tone(120, 24, 1.1, 1, 'sawtooth'); tone(60, 22, 1.4, 1, 'sine') },
    'foe.cancel': () => { tone(NOTE.c3, 24, 0.4, 0.35, 'sawtooth'); for (const [i, hz] of [NOTE.f3 * 2, NOTE.c5, NOTE.f5].entries()) tone(hz, hz, 0.9, 0.11, 'triangle', 0.55 + i * 0.1) },
    'radio.open': () => { hiss(2600, 2300, 0.09, 1, 3); tone(1500, 1500, 0.04, 0.12, 'square', 0.06) },
    'music.won': () => { for (const [i, hz] of [NOTE.f3, NOTE.ab4 / 2, NOTE.c5 / 2, NOTE.f3 * 2, NOTE.ab4, NOTE.c5].entries()) tone(hz, hz, 1.6 - i * 0.12, 0.11, 'triangle', i * 0.13, songs); tone(NOTE.f1, NOTE.f1, 2, 0.3, 'triangle', 0, songs) },
    'music.lost': () => { for (const [i, hz] of [NOTE.c5 / 2, NOTE.ab4 / 2, NOTE.f3, NOTE.eb3].entries()) tone(hz, hz * 0.98, 0.9, 0.1, 'triangle', i * 0.22, songs) },
    // The bridge: the same family as the ground's shots, shields and breaks, an octave down, slower, and muffled by the distance.
    'ship.fire': () => { hiss(2400, 200, 0.4, 1, 0.5, 0, 'lowpass'); tone(160, 34, 0.35, 0.7, 'sawtooth'); tone(60, 30, 0.5, 0.5, 'sine', 0.08) },
    'ship.shield': () => { tone(65, 31, 0.3, 0.7, 'sine'); hiss(300, 90, 0.22, 0.45); tone(NOTE.c3, NOTE.c3 * 0.97, 0.4, 0.06, 'triangle', 0.04) },
    'ship.break': () => { hiss(3200, 160, 0.8, 1, 0.5, 0, 'lowpass'); clang(150, 1.2, 0.24); tone(55, 22, 0.9, 0.9, 'sawtooth'); clang(260, 0.6, 0.12, 0.5) },
    'ship.alongside': () => { tone(90, 45, 0.6, 0.5, 'sine'); clang(120, 0.8, 0.18, 0.3); hiss(800, 2600, 0.5, 0.4, 2, 0.4); for (const [i, hz] of [NOTE.f3, NOTE.c5 / 2, NOTE.f3 * 2].entries()) tone(hz, hz, 1, 0.08, 'triangle', 0.7 + i * 0.1) },
    salvage: () => { clang(620, 0.25, 0.1); tone(NOTE.c5, NOTE.c5, 0.35, 0.12, 'triangle', 0.14); tone(NOTE.f5, NOTE.f5, 0.5, 0.12, 'triangle', 0.24) },
  }

  /** 104 beats a minute, eighths, laid down a little ahead of time. */
  const EIGHTH = 60 / 104 / 2
  const BASS = [NOTE.f1, 0, NOTE.f1, 0, NOTE.ab2 / 2, 0, NOTE.f1, NOTE.c2, NOTE.f1, 0, NOTE.f1, 0, NOTE.eb3 / 4, 0, NOTE.c2, 0]
  const LEAD = [NOTE.c3, NOTE.f3, NOTE.ab2 * 2, NOTE.f3, NOTE.eb3, NOTE.f3, NOTE.c3, NOTE.ab2 * 2]
  const lay = () => {
    if (!ctx || !layer) return
    while (next < ctx.currentTime + 0.25) {
      const delay = Math.max(0, next - ctx.currentTime), i = beat % 16
      const bass = BASS[i]!
      if (bass) tone(bass * 2, bass * 2, EIGHTH * 1.7, 0.2, 'triangle', delay, songs)
      if (i === 0) for (const hz of [NOTE.f2, NOTE.c3, NOTE.ab2 * (beat % 32 ? 1 : 2)]) tone(hz, hz, EIGHTH * 15, 0.035, 'sawtooth', delay, songs)
      if (layer >= 2) { if (i % 2) hiss(7500, 6000, 0.035, 0.06, 1, delay, 'highpass', songs); if (i % 4 === 0) tone(110, 40, 0.14, 0.38, 'sine', delay, songs) }
      if (layer >= 3) { tone(LEAD[beat % 8]! * 2, LEAD[beat % 8]! * 2, EIGHTH * 0.8, 0.045, 'square', delay, songs); if (i % 8 === 4) hiss(1900, 900, 0.12, 0.2, 0.8, delay, 'bandpass', songs) }
      next += EIGHTH; beat += 1
    }
  }
  return {
    play(name) { if (wake()) MADE[name]() },
    music(to) {
      if (!wake()) return
      if (to && !layer) { next = ctx!.currentTime + 0.05; beat = 0; window.clearInterval(timer); timer = window.setInterval(lay, 80) }
      layer = to
      if (!to) window.clearInterval(timer)
    },
    hum(level) {
      if (!wake()) return
      const at = ctx!.currentTime
      if (!level) { if (drone) { drone.gain.gain.cancelScheduledValues(at); drone.gain.gain.setTargetAtTime(0, at, 0.015); drone.a.stop(at + 0.2); drone.b.stop(at + 0.2); drone = null } return }
      if (!drone) {
        const a = ctx!.createOscillator(), b = ctx!.createOscillator(), filter = ctx!.createBiquadFilter(), gain = ctx!.createGain()
        a.type = b.type = 'sawtooth'; filter.type = 'lowpass'; filter.Q.value = 6; gain.gain.value = 0
        a.connect(filter); b.connect(filter); filter.connect(gain); gain.connect(songs); a.start(); b.start()
        drone = { a, b, filter, gain }
      }
      const hz = NOTE.f1 * (1 + level)
      drone.a.frequency.setTargetAtTime(hz, at, 0.3); drone.b.frequency.setTargetAtTime(hz * 1.012, at, 0.3)
      drone.filter.frequency.setTargetAtTime(120 + level * 900, at, 0.3); drone.gain.gain.setTargetAtTime(0.03 + level * 0.12, at, 0.3)
    },
    close() { window.clearInterval(timer); layer = 0; drone = null; void ctx?.close(); ctx = null },
  }
}
/** What a fight plays through. The shell has the one switch, and it's off until the owner says so: then no audio is ever opened.
 * Everything a sound says is on the screen as well: a word over somebody's head, the lights at her feet, the goal's own colour. */
export const fightSounds = (on: boolean): Sounds => (on ? standInSounds() : SILENT)
