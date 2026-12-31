// Plays what the rules say happened, cue by cue, on the board and in the ears. It never decides anything: skip it, and the
// fight is the same (docs/rpg/definition.md §15, The hit).
import { distance, fateOf, fieldTiles, lineTiles, orbitTiles, setupOf, shellTiles, sideOf, signTiles, toward, unitOf, at, type Cue, type Pace, type Part, type State } from '@cyber/rules/battle'
import { HIDDEN, type BoardView } from './board/scene'
import type { SoundName, Sounds } from './sound'
import type { Staging } from './staging'
import { CHARGED, FOUND, JOB, partName } from './words'

export interface Pop { id: number; x: number; y: number; text: string; tone: 'hit' | 'dull' | 'break' | 'mine' | 'call' }
export interface Stagecraft { pop(p: Omit<Pop, 'id'>): void; /** The big attack is off: its card can fall off the strip now, not when the turn ends. */ cancelled(): void; /** The camera's leaving, so numbers pinned to the last view go with it. */ clear(): void; /** Her signature: a second of her, over everything. */ cut(id: string, says?: string): void }

/** How fast it plays. At `off` the camera stays where it is, and there's only what happened. */
const PACE: Readonly<Record<Pace, number>> = { full: 1, quick: 1.6, off: 3 }, HURRY = 6
/** How fast a fight's end plays: the first fight's as a tap would hurry it, the lift moving being what it was for (definition §5). */
export const endingSpeed = (staging: { first?: boolean | undefined }, speed: number): number => (staging.first ? HURRY : speed)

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
        const { order } = c, late = order.kind === 'hold-that-thought' ? m.counts.find((k) => k.id === order.count)!.unit : null
        if (late) { view.flareUp(late, '#ffd666'); call(late, 'Not yet') }
        // Her name has a moment of its own, just after this.
        else if (order.kind === 'go-now' || order.kind === 'pull-her-out') { view.flareUp(order.unit, '#8dffb8'); call(order.unit, order.kind === 'go-now' ? 'Go now' : 'Back you come') }
        else if (order.kind === 'strike-from-orbit') view.wash(orbitTiles(before, order.at), '#ff9a5a')
        else if (order.kind === 'drop-a-wall') { view.wash(order.tiles, '#8fd7e8'); await clock.wait(160); await view.walls(after) }
        await clock.wait(order.kind === 'call-her-name' ? 0 : 520)
      } else if (c.kind === 'resonance') {
        sounds.play('radio.open')
        this.page.cut(c.unit, 'The Captain calls her name')
        await clock.wait(1050)
        view.flareUp(c.unit, '#ffd666')
      } else if (c.kind === 'picked') {
        view.flareUp(c.whom, '#8dffb8'); call(c.unit, 'Your turn')
        await clock.wait(360)
      } else if (c.kind === 'pair') {
        view.flareUp(c.unit, '#ffd666'); view.flareUp(c.with, '#ffd666'); call(c.unit, 'Together')
        await clock.wait(360)
      } else if (c.kind === 'lifted') {
        call(c.unit, 'Lifted out')
        await view.liftsOut(c.unit)
      } else if (c.kind === 'challenge') {
        await leave()
        view.person(c.whom).told.picked = true
        view.flareUp(c.unit, '#ff8a6a'); call(c.unit, 'You'); await clock.wait(320)
        view.flareUp(c.whom, '#ffd666'); call(c.whom, 'Picked')
        await clock.wait(620)
      } else if (c.kind === 'sealed') {
        await leave()
        call(c.unit, 'Shut')
        await view.walls(after)
        await clock.wait(420)
      } else if (c.kind === 'conducts') {
        view.flareUp(c.unit, '#ffd666'); call(c.unit, 'Again'); await clock.wait(280)
        view.flareUp(c.whom, '#ff8a6a')
        await clock.wait(260)
      } else if (c.kind === 'sheds') {
        view.shake(0.7); view.burst(c.unit, 'left', '#a9b9c9', 22, 3.6); view.person(c.unit).broken.add('left'); call(c.unit, 'Drops her armour')
        await clock.wait(700)
      } else if (c.kind === 'decoy') {
        await view.decoy(c.unit, c.at); call(c.unit, 'Not there')
        await clock.wait(420)
      } else if (c.kind === 'shrugs') {
        view.impact(c.unit, c.part, '#c79bff', 1.4); call(c.unit, 'Not yet')
        await clock.wait(420)
      } else if (c.kind === 'seen' || c.kind === 'hides') {
        view.person(c.unit).fade(c.kind === 'seen' ? 1 : HIDDEN); call(c.unit, c.kind === 'seen' ? 'There she is' : 'Gone')
        await clock.wait(320)
      } else if (c.kind === 'ground') {
        view.ground.sync(after)
        if (c.tiles.some((t) => t.kind === 'fire')) { sounds.play('foe.blow'); view.shake(0.3) }
        await clock.wait(320)
      } else if (c.kind === 'smash') {
        view.pose(c.unit, 'aim'); view.shake(0.4)
        await clock.wait(220)
      } else if (c.kind === 'cover-gone') {
        view.coverGoes(c.cover); view.shake(0.4)
        await clock.wait(140)
      } else if (c.kind === 'locked') {
        sounds.play('lock'); view.impact(c.unit, c.arm, '#c79bff', 1.2); call(c.unit, `${partName(m, c.unit, c.arm)} off`)
        await clock.wait(420)
      } else if (c.kind === 'taken') {
        sounds.play('lock'); view.flareUp(c.unit, '#59d9f0'); call(c.unit, 'Ours')
        await clock.wait(420)
      } else if (c.kind === 'quiet') {
        for (const u of after.units) if (u.here && !u.kneels && sideOf(after, u.id) === c.side) view.flareUp(u.id, '#5b6c80')
        await clock.wait(480)
      } else if (c.kind === 'bared') {
        view.person(c.unit).told.bared = true; view.impact(c.unit, 'core', '#ff9b3d', 1.4); call(c.unit, 'Open')
        await clock.wait(260)
      } else if (c.kind === 'sooner') {
        call(c.unit, 'Sooner')
        await clock.wait(200)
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
        view.person(c.unit).told.marked = true; call(c.unit, 'Marked')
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
        // Whoever it's from: the strike she steps into, or a blow that's already on its way and lands on her instead.
        const from = cues.slice(i + 1).find((k): k is Extract<Cue, { kind: 'attack' | 'hit' }> => k.kind === 'attack' || k.kind === 'hit')?.unit ?? c.whom
        if (from !== c.whom) await engage(from, c.whom)
        sounds.play('cover'); view.flareUp(c.unit, '#8df3ff'); call(c.unit, 'Cover')
        goBack = await view.stepIn(c.unit, c.whom, from)
        view.person(c.unit).face = unitOf(after, c.unit).face
        await clock.wait(140)
      } else if (c.kind === 'pinned') {
        view.person(c.unit).told.pinned = true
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
        const shot = after.mission.counts.find((k) => k.id === c.count)!
        // Down a line, down on whoever she's picked, or whatever only this place has.
        if (shot.line) { sounds.play('foe.blow'); await view.beam(shot.unit, c.tiles) } else if (shot.on) { sounds.play('foe.blow'); if (c.tiles[0]) await view.shell(shot.unit, c.tiles[0], c.tiles) } else await view.blow(sounds)
      } else if (c.kind === 'over') {
        this.clearSight(before, [], false)
        this.page.clear()
        // The first fight's end plays as a tap would hurry it: the lift moving is what it was for (the staging's `first`).
        clock.speed = endingSpeed(this.staging, clock.speed)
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
