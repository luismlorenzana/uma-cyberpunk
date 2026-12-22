// Plays what the rules say happened, cue by cue, on the board and in the ears. It never decides anything: skip it, and the
// fight is the same (docs/rpg/definition.md §15, The hit).
import { distance, setupOf, sideOf, toward, unitOf, at, type Cue, type Part, type State } from '@cyber/rpg'
import type { BoardView } from './board/scene'
import type { SoundName, Sounds } from './sound'

export interface Pop { id: number; x: number; y: number; text: string; tone: 'hit' | 'dull' | 'break' | 'mine' }
export interface Stagecraft { pop(p: Omit<Pop, 'id'>): void; /** The big attack is off: its card can fall off the strip now, not when the turn ends. */ cancelled(): void; /** The camera's leaving, so numbers pinned to the last view go with it. */ clear(): void }

const HIT_SOUND: Record<Part, SoundName> = { core: 'hit.core', left: 'hit.arm', right: 'hit.arm', legs: 'hit.legs' }

export class Director {
  /** Foes play faster than you do; a tap on the board hurries whatever's playing. */
  constructor(private readonly view: BoardView, private readonly sounds: Sounds, private readonly page: Stagecraft) {}

  hurry() { this.view.clock.speed = 6 }

  async perform(before: State, cues: readonly Cue[], after: State): Promise<void> {
    const { view, sounds } = this, { clock } = view, m = before.mission
    let close = false
    const pace = (id: string) => { if (clock.speed < 6) clock.speed = sideOf(before, id) === 'crew' ? 1 : 1.35 }
    for (let i = 0; i < cues.length; i += 1) {
      const c = cues[i]!
      if (c.kind === 'turn') {
        if (close) { close = false; this.page.clear(); await view.cameraHome() }
        for (const u of before.units) view.person(u.id).active = u.id === c.unit
        pace(c.unit)
        this.heat(after)
        if (sideOf(before, c.unit) === 'crew') sounds.play('turn.yours')
        else await clock.wait(180)
      } else if (c.kind === 'charge') {
        const p = view.person(c.unit)
        p.charge = c.now
        if (c.why === 'spilled') { sounds.play('charge.spill'); view.burst(c.unit, 'legs', '#ffd666', 14, 2.2); await clock.wait(180) }
        else if (c.why !== 'spent') {
          sounds.play(`charge.${Math.max(1, Math.min(3, c.now))}` as SoundName)
          if (c.why === 'hold') { view.flareUp(c.unit, '#ffd666'); await clock.wait(260) }
        }
      } else if (c.kind === 'move') {
        let n = 0
        await view.walk(c.unit, c.path, () => { n += 1; sounds.play(sideOf(before, c.unit) === 'crew' ? 'step.light' : 'step.heavy') })
        await clock.wait(60)
      } else if (c.kind === 'face') view.person(c.unit).face = c.face
      else if (c.kind === 'attack') {
        const w = setupOf(m, c.unit).arms[c.arm], hits = cues.slice(i + 1).findIndex((k) => k.kind === 'attack')
        const mine = cues.slice(i + 1, hits < 0 ? undefined : i + 1 + hits).filter((k): k is Extract<Cue, { kind: 'hit' }> => k.kind === 'hit' && k.unit === c.unit)
        const near = distance(at(unitOf(after, c.unit)), at(unitOf(after, c.target))) === 1 && w === 'blade'
        if (c.by === 'strike') { close = true; await view.cameraStrike(c.unit, c.target); this.clearSight(before, [c.unit, c.target], true) }
        if (c.by === 'join') { sounds.play('join'); view.flareUp(c.unit, '#8df3ff'); view.person(c.unit).face = facing(after, c.unit, c.target); await clock.wait(170) }
        if (c.by === 'counter') { sounds.play('counter'); view.flareUp(c.unit, '#ff8a6a'); await clock.wait(200) }
        view.pose(c.unit, 'aim')
        await clock.wait(c.by === 'strike' ? 170 : 90)
        if (near) { sounds.play('swing.blade'); await view.lunge(c.unit, c.target); view.slash(c.target, mine[0]?.part ?? 'core', '#dff6ff') }
        else if (w === 'machine-gun') for (const h of mine) { sounds.play('shot.burst'); await view.tracer(c.unit, c.target, h.part, '#ff9a6a') }
        else { sounds.play('shot.rifle'); view.shake(0.18); await view.tracer(c.unit, c.target, mine[0]?.part ?? 'core', '#bdf6ff') }
      } else if (c.kind === 'hit') {
        const crewHurt = sideOf(before, c.target) === 'crew', p = view.point(c.target, c.part)
        sounds.play(c.dull ? 'hit.dull' : HIT_SOUND[c.part])
        view.impact(c.target, c.part, c.dull ? '#8fa4b8' : '#fff0c2', c.dull ? 0.5 : 0.9)
        if (!c.dull) view.burst(c.target, c.part, '#ffc36a', 7)
        this.page.pop({ x: p.x, y: p.y, text: `${c.amount}`, tone: c.now === 0 ? 'break' : c.dull ? 'dull' : crewHurt ? 'mine' : 'hit' })
        view.shake(c.dull ? 0.15 : 0.38)
        clock.freeze(c.dull ? 20 : 55)
        void view.knock(c.target, c.unit, c.dull)
        await clock.wait(cues[i + 1]?.kind === 'hit' ? 90 : 230)
      } else if (c.kind === 'break') {
        const p = view.person(c.target)
        clock.freeze(120)
        sounds.play(c.part === 'legs' ? 'break.legs' : c.part === 'core' ? 'break.legs' : 'break.arm')
        view.shake(0.85)
        view.burst(c.target, c.part, '#ffb14d', 26, 4.2)
        view.impact(c.target, c.part, '#ffd9a0', 1.7)
        p.broken.add(c.part)
        await clock.wait(c.part === 'core' ? 80 : 340)
      } else if (c.kind === 'kneel') {
        // The only silence in the mix.
        sounds.music(0)
        await clock.wait(260)
        view.person(c.unit).kneels = true
        sounds.play('kneel')
        await clock.wait(620)
        if (sideOf(before, c.unit) === 'foe') await view.light(c.unit, unitOf(after, c.unit).hp.left > 0)
        this.heat(after)
      } else if (c.kind === 'cancel') {
        sounds.hum(0); view.heat(0)
        sounds.play('foe.cancel')
        this.page.cancelled()
        await view.armFalls(m.counts.find((k) => k.id === c.count)!.unit)
        await clock.wait(250)
      } else if (c.kind === 'blow') {
        if (close) { close = false; this.page.clear(); await view.cameraHome() }
        sounds.hum(1); sounds.music(0)
        await view.liftDrops(() => { sounds.hum(0); sounds.play('foe.blow') })
        await clock.wait(700)
      } else if (c.kind === 'over') {
        this.clearSight(before, [], false)
        this.page.clear()
        await view.cameraHome(700)
        close = false
        if (c.ending.won) await view.liftGoes()
      }
    }
    this.clearSight(before, [], false)
    this.page.clear()
    if (close) await view.cameraHome()
    clock.speed = 1
    view.sync(after)
    this.heat(after)
  }

  /** How loud the cannon is getting, and the music with it. */
  heat(s: State) {
    const count = s.counts[0]
    if (!count || s.over) { this.view.heat(0); this.sounds.hum(0); return }
    const total = s.mission.counts.find((c) => c.id === count.id)!.at, level = 0.25 + 0.75 * Math.min(1, s.time / (total * 0.85))
    this.view.heat(level); this.sounds.hum(level)
    this.sounds.music(level > 0.8 ? 3 : level > 0.45 ? 2 : 1)
  }
  /** A machine between the camera and the two of them goes thin. */
  private clearSight(s: State, who: readonly string[], on: boolean) {
    const big = s.units.filter((u) => setupOf(s.mission, u.id).fixed && !who.includes(u.id)).map((u) => u.id)
    this.view.clear(big, on)
  }
}
const facing = (s: State, a: string, b: string) => toward(at(unitOf(s, a)), at(unitOf(s, b)))
