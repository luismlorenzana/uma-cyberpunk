// Plays what the rules say happened, cue by cue, on the board and in the ears. It never decides anything: skip it, and the
// fight is the same (docs/rpg/definition.md §15, The hit).
import { distance, fateOf, fieldTiles, lineTiles, setupOf, shellTiles, sideOf, signTiles, toward, unitOf, at, type Cue, type Pace, type Part, type State } from '@cyber/rules/battle'
import type { BoardView } from './board/scene'
import type { SoundName, Sounds } from './sound'
import type { Staging } from './staging'
import { CHARGED, FOUND, JOB, partName } from './words'

export interface Pop { id: number; x: number; y: number; text: string; tone: 'hit' | 'dull' | 'break' | 'mine' | 'call' }
export interface Stagecraft { pop(p: Omit<Pop, 'id'>): void; /** The big attack is off: its card can fall off the strip now, not when the turn ends. */ cancelled(): void; /** The camera's leaving, so numbers pinned to the last view go with it. */ clear(): void; /** Her signature: a second of her, over everything. */ cut(id: string): void }

/** How fast it plays. At `off` the camera stays where it is, and there's only what happened. */
const PACE: Readonly<Record<Pace, number>> = { full: 1, quick: 1.6, off: 3 }, HURRY = 6

const HIT_SOUND: Record<Part, SoundName> = { core: 'hit.core', left: 'hit.arm', right: 'hit.arm', legs: 'hit.legs' }

export class Director {
  /** Foes play faster than you do; a tap on the board hurries whatever's playing. */
  constructor(private readonly view: BoardView, private readonly sounds: Sounds, private readonly page: Stagecraft, private readonly staging: Staging, /** How it's been asked to play. */ private readonly speed: Pace = 'full') {}

  hurry() { this.view.clock.speed = HURRY }

  async perform(before: State, cues: readonly Cue[], after: State): Promise<void> {
    const { view, sounds } = this, { clock } = view, m = before.mission
    let close = false, goBack: (() => Promise<void>) | null = null
    // The more of them there are, the quicker each one goes.
    const quick = Math.min(1.8, 1.2 + before.units.filter((u) => !u.kneels && sideOf(before, u.id) === 'foe').length * 0.12)
    const rate = PACE[this.speed]
    const pace = (id: string) => { if (clock.speed < HURRY) clock.speed = rate * (sideOf(before, id) === 'crew' ? 1 : quick) }
    const engage = async (a: string, b: string) => { if (close || this.speed === 'off') return; close = true; await view.cameraStrike(a, b); this.clearSight(before, [a, b], true) }
    const leave = async (ms?: number) => { if (goBack) { await goBack(); goBack = null } if (close) { close = false; this.page.clear(); await view.cameraHome(ms) } }
    /** A word over somebody's head. */
    const call = (id: string, text: string) => { const p = view.point(id); this.page.pop({ x: p.x, y: p.y, text, tone: 'call' }) }
    const nextAttack = (from: number) => cues.slice(from).find((k): k is Extract<Cue, { kind: 'attack' }> => k.kind === 'attack')
    for (let i = 0; i < cues.length; i += 1) {
      const c = cues[i]!
      if (c.kind === 'turn') {
        await leave()
        for (const u of before.units) view.person(u.id).active = u.id === c.unit
        pace(c.unit)
        this.heat(after)
        if (sideOf(before, c.unit) === 'crew') sounds.play('turn.yours')
        else await clock.wait(180)
      } else if (c.kind === 'order') {
        const on = c.order.kind === 'go-now' ? c.order.unit : m.counts.find((k) => c.order.kind === 'hold-that-thought' && k.id === c.order.count)!.unit
        view.flareUp(on, c.order.kind === 'go-now' ? '#8dffb8' : '#ffd666'); call(on, c.order.kind === 'go-now' ? 'Go now' : 'Not yet')
        await clock.wait(520)
      } else if (c.kind === 'push') {
        if (c.path.length > 1 || c.into) await view.shove(c.unit, c.path, c.into)
        if (c.fell) call(c.unit, 'Falls')
      } else if (c.kind === 'change') {
        await leave()
        await view.changes(c.change)
      } else if (c.kind === 'use') await view.uses(c.what)
      else if (c.kind === 'job') {
        view.flareUp(c.unit, '#ffd666'); call(c.unit, JOB[c.job.kind].name)
        await clock.wait(260)
        if (c.job.kind === 'wall') await view.walls(after)
        else if (c.job.kind === 'shell') await view.shell(c.unit, c.job.at, shellTiles(after, c.job.at))
        else if (c.job.kind === 'jam') { view.impact(c.job.unit, 'core', '#c79bff', 1.6); call(c.job.unit, 'Jammed') }
      } else if (c.kind === 'sign') {
        const { aim } = c, from = at(unitOf(before, c.unit)), here = cues.reduce((t, k) => (k.kind === 'move' && k.unit === c.unit ? k.path.at(-1)! : t), from)
        sounds.play('radio.open')
        this.page.cut(c.unit)
        await clock.wait(1050)
        view.flareUp(c.unit, '#ffd666')
        if (aim.kind === 'line') { const row = lineTiles(before, here, aim.dir); view.pose(c.unit, 'aim'); view.wash(row, '#bdf6ff'); await clock.wait(160); await view.beam(c.unit, row) }
        else if (aim.kind === 'leap') await view.leapTo(c.unit, aim.at)
        else if (aim.kind === 'swap') await view.trade(c.unit, aim.unit)
        else if (aim.kind === 'cone' || aim.kind === 'ring') { view.pose(c.unit, 'aim'); view.wash(signTiles(before, here, aim), '#bdf6ff'); view.shake(0.6); await clock.wait(320) }
        else if (aim.kind === 'field') { view.wash(fieldTiles(before, aim.at), '#8dffb8'); await clock.wait(360) }
        else view.impact(aim.unit, 'core', '#c79bff', 2.2)
      } else if (c.kind === 'marked') {
        view.person(c.unit).marked = true; call(c.unit, 'Marked')
        await clock.wait(380)
      } else if (c.kind === 'later') {
        call(c.unit, 'Later')
        await clock.wait(200)
      } else if (c.kind === 'walled') await view.walls(after)
      else if (c.kind === 'mend') {
        if (c.now > 0) view.person(c.unit).broken.delete(c.part)
        view.flareUp(c.unit, '#8dffb8'); call(c.unit, `${partName(m, c.unit, c.part)} +${c.now - c.was}`)
        await clock.wait(420)
      } else if (c.kind === 'rise') {
        view.flareUp(c.unit, '#8dffb8'); view.person(c.unit).kneels = false; call(c.unit, 'Up she gets')
        await clock.wait(520)
      } else if (c.kind === 'leave') {
        call(c.unit, 'Breaks off')
        await clock.wait(200)
        await view.leaves(c.unit)
      } else if (c.kind === 'arrive') {
        await view.arrive(c.unit, c.at, () => sounds.play('step.heavy'))
        await clock.wait(160)
      } else if (c.kind === 'charge') {
        const p = view.person(c.unit)
        p.charge = c.now
        if (c.why === 'spilled') { sounds.play('charge.spill'); view.burst(c.unit, 'legs', '#ffd666', 14, 2.2); await clock.wait(180) }
        else if (c.why !== 'spent') {
          sounds.play(`charge.${Math.max(1, Math.min(3, c.now))}` as SoundName)
          if (c.why === 'hold') { view.flareUp(c.unit, '#ffd666'); call(c.unit, '+1 Charge'); await clock.wait(260) }
        }
      } else if (c.kind === 'move') {
        let n = 0
        await view.walk(c.unit, c.path, () => { n += 1; sounds.play(sideOf(before, c.unit) === 'crew' ? 'step.light' : 'step.heavy') }, c.lunge)
        if (c.lunge) sounds.play('climb')
        await clock.wait(60)
      } else if (c.kind === 'face') view.person(c.unit).face = c.face
      else if (c.kind === 'charged') {
        const on = nextAttack(i)
        if (on) await engage(c.unit, on.target)
        view.flareUp(c.unit, '#ffd666'); call(c.unit, CHARGED[c.move].name)
        await clock.wait(260)
      } else if (c.kind === 'cover') {
        const on = nextAttack(i)!
        await engage(on.unit, c.whom)
        sounds.play('cover'); view.flareUp(c.unit, '#8df3ff'); call(c.unit, 'Cover')
        goBack = await view.stepIn(c.unit, c.whom, on.unit)
        view.person(c.unit).face = unitOf(after, c.unit).face
        await clock.wait(140)
      } else if (c.kind === 'pinned') {
        view.person(c.unit).pinned = true
        sounds.play('lock'); call(c.unit, 'Pinned')
        await clock.wait(360)
      } else if (c.kind === 'open') {
        close = true
        sounds.music(0)
        await view.cameraOn(c.whom)
        sounds.play('collar.open')
        await view.opens(c.whom, after)
        await clock.wait(900)
      } else if (c.kind === 'prize') {
        sounds.play('salvage'); view.flareUp(c.unit, '#ffd666'); view.found(after)
        call(c.unit, (FOUND[c.prize] ?? 'Got it').split(',')[0]!)
        await clock.wait(420)
      } else if (c.kind === 'attack') {
        const w = setupOf(m, c.unit).arms[c.arm], hits = cues.slice(i + 1).findIndex((k) => k.kind === 'attack')
        const mine = cues.slice(i + 1, hits < 0 ? undefined : i + 1 + hits).filter((k): k is Extract<Cue, { kind: 'hit' }> => k.kind === 'hit' && k.unit === c.unit)
        const near = distance(at(unitOf(after, c.unit)), at(unitOf(after, c.target))) === 1 && (w === 'blade' || w === 'loader')
        if (c.by === 'strike') await engage(c.unit, c.target)
        if (c.by === 'join') { sounds.play('join'); view.flareUp(c.unit, '#8df3ff'); call(c.unit, 'Joins in'); view.person(c.unit).face = facing(after, c.unit, c.target); await clock.wait(170) }
        if (c.by === 'counter') { sounds.play('counter'); view.flareUp(c.unit, '#ff8a6a'); call(c.unit, 'Answers'); await clock.wait(200) }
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
        // Said as well as shown. A broken Core kneels, and that says itself.
        if (c.part !== 'core') call(c.target, `${partName(m, c.target, c.part)} ${c.part === 'legs' ? 'break' : 'breaks'}`)
        await clock.wait(c.part === 'core' ? 80 : 340)
      } else if (c.kind === 'kneel') {
        // The only silence in the mix.
        sounds.music(0)
        await clock.wait(260)
        view.person(c.unit).kneels = true
        sounds.play('kneel')
        await clock.wait(620)
        if (sideOf(before, c.unit) === 'foe') { const setup = setupOf(m, c.unit), leaves = setup.arms.left === 'shield' && unitOf(after, c.unit).hp.left > 0; await (fateOf(setup) === 'freed' ? view.goesHome(c.unit, leaves) : view.light(c.unit, leaves)) }
        this.heat(after)
      } else if (c.kind === 'cancel') {
        sounds.hum(0); view.heat(0)
        sounds.play('foe.cancel')
        this.page.cancelled()
        await view.armFalls(m.counts.find((k) => k.id === c.count)!.unit)
        await clock.wait(250)
      } else if (c.kind === 'blow') {
        await leave()
        const shot = m.counts.find((k) => k.id === c.count)!
        if (shot.line) { sounds.play('foe.blow'); await view.beam(shot.unit, c.tiles) } else await view.blow(sounds)
      } else if (c.kind === 'over') {
        this.clearSight(before, [], false)
        this.page.clear()
        await leave(700)
        await view.ends(c.ending, sounds)
      }
    }
    this.clearSight(before, [], false)
    await leave()
    this.page.clear()
    clock.speed = 1
    view.sync(after)
    this.heat(after)
  }

  /** How close it is to going wrong: the music follows it, and the hum if this place has one. */
  heat(s: State) {
    const level = s.over ? 0 : this.staging.tension(s)
    this.view.heat(level); this.sounds.hum(this.staging.hums ? level : 0)
    if (!level) return
    this.sounds.music(level > 0.8 ? 3 : level > 0.45 ? 2 : 1)
  }
  /** A machine between the camera and the two of them goes thin. */
  private clearSight(s: State, who: readonly string[], on: boolean) {
    const big = s.units.filter((u) => setupOf(s.mission, u.id).fixed && !who.includes(u.id)).map((u) => u.id)
    this.view.clear(big, on)
  }
}
const facing = (s: State, a: string, b: string) => toward(at(unitOf(s, a)), at(unitOf(s, b)))
