// Renders every stand-in sound offline and says how loud and how long it is. `?hear` runs it.
import { standInSounds, type SoundName } from '../sound'
const NAMES: SoundName[] = ['turn.yours', 'tile.pick', 'turn.confirm', 'rewind', 'step.light', 'step.heavy', 'climb', 'charge.1', 'charge.2', 'charge.3', 'charge.spill', 'shot.rifle', 'shot.burst', 'swing.blade', 'hit.arm', 'hit.legs', 'hit.core', 'hit.dull', 'break.arm', 'break.legs', 'kneel', 'join', 'cover', 'counter', 'lock', 'door', 'collar.open', 'part.fit', 'foe.windup', 'foe.blow', 'foe.cancel', 'radio.open', 'salvage', 'music.won', 'music.lost']
export async function hear() {
  const Real = window.AudioContext, out: Record<string, string> = {}
  for (const name of NAMES) {
    let offline!: OfflineAudioContext
    Object.assign(window, { AudioContext: function () { offline = new OfflineAudioContext(1, 44100 * 2.5, 44100); return offline } })
    standInSounds().play(name)
    const d = (await offline.startRendering()).getChannelData(0)
    let peak = 0, end = 0, sum = 0
    for (let i = 0; i < d.length; i += 1) { const v = Math.abs(d[i]!); peak = Math.max(peak, v); if (v > 0.004) end = i; sum += v * v }
    out[name] = `${peak.toFixed(2)} ${(end / 44100).toFixed(2)}s ${(10 * Math.log10(sum / Math.max(1, end))).toFixed(0)}dB`
  }
  window.AudioContext = Real
  return out
}
